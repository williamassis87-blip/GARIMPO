import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Headset, Minus, Sparkles, Target } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOportunidades } from '../lib/dados'
import { diagnosticar, type ResultadoDiagnostico } from '../lib/diagnostico'
import { data, dataHora, reais, relativo, rotuloStatus } from '../lib/formato'
import type { Evento } from '../lib/tipos'
import Cabecalho from '../ui/Cabecalho'
import ListaOportunidades from '../ui/ListaOportunidades'
import PainelOportunidade from '../ui/PainelOportunidade'
import Vazio from '../ui/Vazio'
import ColarConversa from '../componentes/ColarConversa'

interface Ficha {
  cliente: { nome: string; cnpj: string | null; cidade: string | null; bairro: string | null; segmento: string | null; cliente_desde: string | null; valor_mensal: number | null }
  assinaturas: { produto: string; valor_mensal: number | null; desde: string | null }[]
  lacunas: { produto: string; preco_mensal: number | null }[]
  google: { nota: number; total_avaliacoes: number; coletado_em: string } | null
  ultimo_diagnostico: { resumo: string; gerado_em: string } | null
}
interface Conversa { id: string; id_externo: string; origem: string; encerrado_em: string | null; mensagens: { autor: string; texto: string }[] }
type ItemHistorico = { quando: string; tipo: 'conversa' | 'evento' | 'diagnostico'; titulo: string; detalhe?: string }

export default function FichaCliente() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const admin = perfil?.papel === 'admin'
  const { linhas, recarregar } = useOportunidades()
  const [ficha, setFicha] = useState<Ficha | null | undefined>(undefined)
  const [conversas, setConversas] = useState<Conversa[]>([])
  const [diagnosticos, setDiagnosticos] = useState<{ resumo: string; gerado_em: string }[]>([])
  const [eventos, setEventos] = useState<Evento[]>([])
  const [abertaId, setAbertaId] = useState<string | null>(null)
  const [rodando, setRodando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoDiagnostico | null>(null)

  const oportunidades = useMemo(() => linhas.filter((o) => o.cliente_id === id), [linhas, id])

  const carregar = useCallback(async () => {
    const [{ data: f }, { data: cv }, { data: dg }] = await Promise.all([
      supabase.rpc('ficha_cliente', { p_cliente: id }),
      supabase.from('conversas').select('id, id_externo, origem, encerrado_em, mensagens').eq('cliente_id', id).order('encerrado_em', { ascending: false }),
      supabase.from('diagnosticos').select('resumo, gerado_em').eq('cliente_id', id).order('gerado_em', { ascending: false }),
    ])
    setFicha((f as Ficha) ?? null); setConversas((cv ?? []) as Conversa[]); setDiagnosticos(dg ?? [])
  }, [id])
  useEffect(() => { carregar() }, [carregar])

  const idsOport = oportunidades.map((o) => o.id).join(',')
  useEffect(() => {
    if (!idsOport) { setEventos([]); return }
    supabase.from('oportunidade_eventos').select('id, oportunidade_id, status_de, status_para, user_id, criado_em')
      .in('oportunidade_id', idsOport.split(',')).then(({ data: ev }) => setEventos((ev ?? []) as Evento[]))
  }, [idsOport])

  const historico: ItemHistorico[] = useMemo(() => {
    const produto = Object.fromEntries(oportunidades.map((o) => [o.id, o.produto]))
    return [
      ...conversas.filter((c) => c.encerrado_em).map((c) => ({
        quando: c.encerrado_em!, tipo: 'conversa' as const,
        titulo: c.origem === 'gestor7' ? 'Chamado no Gestor 7' : 'Conversa de suporte registrada',
        detalhe: c.mensagens.find((m) => m.autor === 'cliente')?.texto,
      })),
      ...eventos.map((e) => ({
        quando: e.criado_em, tipo: 'evento' as const,
        titulo: e.status_de ? `${produto[e.oportunidade_id] ?? 'Oportunidade'}: ${rotuloStatus[e.status_para].toLowerCase()}` : `Oportunidade identificada: ${produto[e.oportunidade_id] ?? ''}`,
      })),
      ...diagnosticos.map((d) => ({ quando: d.gerado_em, tipo: 'diagnostico' as const, titulo: 'Diagnóstico gerado', detalhe: d.resumo })),
    ].sort((a, b) => b.quando.localeCompare(a.quando))
  }, [conversas, eventos, diagnosticos, oportunidades])

  const gerar = async () => {
    setRodando(true); setResultado(null)
    const r = await diagnosticar(id!)
    setResultado(r); setRodando(false)
    if (!r.erro) { carregar(); recarregar() }
  }

  if (ficha === undefined) return <div className="h-40 animate-pulse rounded-lg bg-superficie" />
  if (ficha === null) return <Vazio titulo="Cliente não encontrado" texto="Ele não existe ou não está na sua carteira." acao={<Link to="/carteira" className="btn-secundario">Voltar à carteira</Link>} />
  const c = ficha.cliente
  const aberta = linhas.find((o) => o.id === abertaId)
  const icone = { conversa: Headset, evento: Target, diagnostico: Sparkles }

  return (
    <>
      <Link to="/carteira" className="mb-3 inline-flex items-center gap-1 text-sm text-suave hover:text-texto"><ArrowLeft size={14} /> Carteira</Link>
      <Cabecalho titulo={c.nome}
        descricao={[c.segmento, [c.bairro, c.cidade].filter(Boolean).join(', '), c.cnpj && `CNPJ ${c.cnpj}`, c.cliente_desde && `cliente desde ${data(c.cliente_desde)}`].filter(Boolean).join(' · ')}
        acoes={admin && <button className="btn-secundario" onClick={gerar} disabled={rodando}><Sparkles size={14} className="text-oportunidade" /> {rodando ? 'Analisando…' : 'Gerar diagnóstico'}</button>} />

      {resultado?.erro && <p className="mb-4 text-sm text-atencao">{resultado.erro}</p>}
      {resultado && !resultado.erro && (
        <div className="mb-4 text-sm text-suave">
          <span className="text-sucesso">{resultado.criadas} nova(s), {resultado.atualizadas} atualizada(s).</span>
          {!!resultado.descartadas?.length && (
            <details className="mt-1"><summary className="cursor-pointer">{resultado.descartadas.length} sugestão(ões) da IA descartada(s) pelas regras</summary>
              <ul className="mt-1 list-disc pl-5 text-xs">{resultado.descartadas.map((d, i) => <li key={i}><span className="text-texto">{d.produto}</span>: {d.motivo_descarte}</li>)}</ul>
            </details>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <section className="painel overflow-hidden">
            <div className="flex items-center justify-between border-b border-divisor px-4 py-3">
              <h2 className="text-sm font-semibold">Oportunidades</h2>
              <span className="text-xs text-fraco">{oportunidades.length}</span>
            </div>
            {oportunidades.length === 0 ? <Vazio titulo="Nenhuma oportunidade" texto={admin ? 'Gere um diagnóstico para analisar este cliente.' : undefined} />
              : <ListaOportunidades itens={oportunidades} semCliente aoAbrir={(o) => setAbertaId(o.id)} />}
          </section>

          <section className="painel">
            <div className="border-b border-divisor px-4 py-3"><h2 className="text-sm font-semibold">Resumo do diagnóstico</h2></div>
            <div className="px-4 py-3 text-sm">
              {ficha.ultimo_diagnostico ? <><p>{ficha.ultimo_diagnostico.resumo}</p><p className="mt-1 text-2xs text-fraco">{dataHora(ficha.ultimo_diagnostico.gerado_em)}</p></>
                : <p className="text-suave">Ainda não há diagnóstico por IA para este cliente.</p>}
            </div>
          </section>

          <section className="painel">
            <div className="flex items-center justify-between border-b border-divisor px-4 py-3">
              <h2 className="text-sm font-semibold">Histórico de interações</h2>
              {admin && <ColarConversa clienteId={id!} revendaId={perfil!.revenda_id} aoSalvar={carregar} />}
            </div>
            {historico.length === 0 ? <Vazio titulo="Sem interações registradas" /> : (
              <ol className="divide-y divide-divisor">
                {historico.slice(0, 30).map((h, i) => {
                  const Icone = icone[h.tipo]
                  return (
                    <li key={i} className="flex gap-3 px-4 py-3">
                      <Icone size={15} className="mt-0.5 shrink-0 text-fraco" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm">{h.titulo}</div>
                        {h.detalhe && <p className="mt-0.5 line-clamp-2 text-sm text-suave">{h.detalhe}</p>}
                      </div>
                      <span className="shrink-0 text-2xs text-fraco" title={dataHora(h.quando)}>{relativo(h.quando)}</span>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="painel">
            <div className="flex items-center justify-between border-b border-divisor px-4 py-3">
              <h2 className="text-sm font-semibold">Contratados</h2>
              <span className="num text-xs text-suave">{c.valor_mensal ? `${reais(c.valor_mensal)}/mês` : ''}</span>
            </div>
            <ul className="px-4 py-2">
              {ficha.assinaturas.length === 0 && <li className="py-1.5 text-sm text-fraco">Nenhum produto.</li>}
              {ficha.assinaturas.map((a) => (
                <li key={a.produto} className="flex items-center gap-2 py-1.5 text-sm">
                  <Check size={14} className="shrink-0 text-sucesso" /><span className="flex-1 truncate">{a.produto}</span>
                  <span className="num text-xs text-fraco">{a.valor_mensal ? reais(a.valor_mensal) : '—'}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="painel">
            <div className="border-b border-divisor px-4 py-3"><h2 className="text-sm font-semibold">Ainda não possui</h2></div>
            <ul className="px-4 py-2">
              {ficha.lacunas.length === 0 && <li className="py-1.5 text-sm text-fraco">Já tem todo o portfólio.</li>}
              {ficha.lacunas.map((l) => (
                <li key={l.produto} className="flex items-center gap-2 py-1.5 text-sm text-suave">
                  <Minus size={14} className="shrink-0 text-fraco" /><span className="flex-1 truncate">{l.produto}</span>
                  <span className="num text-xs text-fraco">{l.preco_mensal ? `${reais(l.preco_mensal)}/mês` : '—'}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="painel px-4 py-3">
            <div className="text-sm font-semibold">Google</div>
            {ficha.google ? <p className="mt-1 text-sm"><span className="num font-medium">{ficha.google.nota}</span> <span className="text-suave">· {ficha.google.total_avaliacoes} avaliações · {data(ficha.google.coletado_em)}</span></p>
              : <p className="mt-1 text-sm text-suave">Ainda não vinculado.</p>}
          </section>
        </aside>
      </div>

      {aberta && <PainelOportunidade oportunidade={aberta} aoFechar={() => setAbertaId(null)} aoMudar={recarregar} />}
    </>
  )
}
