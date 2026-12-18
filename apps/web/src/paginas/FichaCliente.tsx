import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { useSessao } from '../lib/sessao'
import { diagnosticar, type ResultadoDiagnostico } from '../lib/diagnostico'
import ColarConversa from '../componentes/ColarConversa'
import { supabase } from '../lib/supabase'
import { corStatus, corUrgencia, data, reais, rotuloStatus, rotuloUrgencia } from '../lib/formato'
import type { Status, Urgencia } from '../lib/tipos'

interface Ficha {
  cliente: { nome: string; cnpj: string | null; cidade: string | null; bairro: string | null; segmento: string | null; cliente_desde: string | null; valor_mensal: number | null }
  assinaturas: { produto: string; valor_mensal: number | null; desde: string | null }[]
  lacunas: { produto: string; preco_mensal: number | null }[]
  google: { nota: number; total_avaliacoes: number; coletado_em: string } | null
  ultimo_diagnostico: { resumo: string; gerado_em: string } | null
  oportunidades_abertas: { id: string; produto: string; urgencia: Urgencia; status: Status }[]
}

export default function FichaCliente() {
  const { id } = useParams()
  const [ficha, setFicha] = useState<Ficha | null | undefined>(undefined)
  const { perfil } = useSessao()
  const [rodando, setRodando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoDiagnostico | null>(null)

  const carregar = () => supabase.rpc('ficha_cliente', { p_cliente: id }).then(({ data }) => setFicha((data as Ficha) ?? null))
  useEffect(() => { carregar() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const gerar = async () => {
    setRodando(true)
    setResultado(null)
    const r = await diagnosticar(id!)
    setResultado(r)
    setRodando(false)
    if (!r.erro) carregar()
  }

  if (ficha === undefined) return <p className="text-slate-500">Carregando…</p>
  if (ficha === null) return <p>Cliente não encontrado ou sem acesso.</p>
  const c = ficha.cliente

  return (
    <div className="space-y-4">
      <Link to="/carteira" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft size={14} /> Carteira</Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{c.nome}</h1>
        <p className="text-sm text-slate-500">{c.segmento} · {c.bairro}, {c.cidade} · CNPJ {c.cnpj} · cliente desde {data(c.cliente_desde)}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="cartao">
          <h2 className="mb-2 text-sm font-semibold text-slate-500">Tem ({reais(c.valor_mensal)}/mês)</h2>
          <ul className="space-y-1 text-sm">
            {ficha.assinaturas.map((a) => <li key={a.produto} className="flex justify-between"><span>{a.produto}</span><span className="tabular-nums text-slate-500">{a.valor_mensal ? reais(a.valor_mensal) : "—"}</span></li>)}
          </ul>
        </div>
        <div className="cartao">
          <h2 className="mb-2 text-sm font-semibold text-slate-500">Falta do portfólio</h2>
          <ul className="space-y-1 text-sm">
            {ficha.lacunas.map((l) => <li key={l.produto} className="flex justify-between"><span>{l.produto}</span><span className="tabular-nums text-slate-500">{reais(l.preco_mensal)}</span></li>)}
          </ul>
        </div>
        <div className="cartao">
          <h2 className="mb-2 text-sm font-semibold text-slate-500">Google</h2>
          {ficha.google ? (
            <p className="text-sm">⭐ {ficha.google.nota} · {ficha.google.total_avaliacoes} avaliações<br /><span className="text-xs text-slate-500">coletado em {data(ficha.google.coletado_em)}</span></p>
          ) : <p className="text-sm text-slate-500">Ainda não vinculado (fase 2).</p>}
        </div>
      </div>
      <div className="cartao">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-500">Último diagnóstico</h2>
          {perfil?.papel === 'admin' && (
            <button className="botao-primario" onClick={gerar} disabled={rodando}>
              <Sparkles size={14} /> {rodando ? 'Analisando…' : 'Gerar diagnóstico'}
            </button>
          )}
        </div>
        {resultado?.erro && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{resultado.erro}</p>}
        {resultado && !resultado.erro && (
          <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <p className="font-medium">{resultado.criadas} nova(s), {resultado.atualizadas} atualizada(s).</p>
            {!!resultado.descartadas?.length && (
              <details className="mt-1 text-xs text-slate-600">
                <summary className="cursor-pointer">{resultado.descartadas.length} sugestão(ões) da IA descartada(s) pelas regras</summary>
                <ul className="mt-1 list-disc pl-4">{resultado.descartadas.map((d, i) => <li key={i}><strong>{d.produto}</strong>: {d.motivo_descarte}</li>)}</ul>
              </details>
            )}
          </div>
        )}
        {ficha.ultimo_diagnostico ? (
          <p className="text-sm">{ficha.ultimo_diagnostico.resumo} <span className="text-xs text-slate-500">({data(ficha.ultimo_diagnostico.gerado_em)})</span></p>
        ) : <p className="text-sm text-slate-500">Nenhum diagnóstico gerado ainda.</p>}
        {perfil?.papel === 'admin' && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <ColarConversa clienteId={id!} revendaId={perfil.revenda_id} aoSalvar={carregar} />
          </div>
        )}
      </div>
      <div className="cartao">
        <h2 className="mb-2 text-sm font-semibold text-slate-500">Oportunidades abertas</h2>
        {ficha.oportunidades_abertas.length === 0 ? <p className="text-sm text-slate-500">Nenhuma.</p> : (
          <ul className="space-y-2 text-sm">
            {ficha.oportunidades_abertas.map((o) => (
              <li key={o.id} className="flex items-center justify-between">
                <span>{o.produto}</span>
                <span className="flex gap-1.5"><span className={`selo ${corUrgencia[o.urgencia]}`}>{rotuloUrgencia[o.urgencia]}</span><span className={`selo ${corStatus[o.status]}`}>{rotuloStatus[o.status]}</span></span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
