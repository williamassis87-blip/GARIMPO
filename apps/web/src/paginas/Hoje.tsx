import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useOportunidades } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import { supabase } from '../lib/supabase'
import { estaAberta } from '../lib/tipos'
import { percentual, reais, relativo } from '../lib/formato'
import Cabecalho from '../ui/Cabecalho'
import FaixaIndicadores from '../ui/FaixaIndicadores'
import ListaOportunidades from '../ui/ListaOportunidades'
import PainelOportunidade from '../ui/PainelOportunidade'
import Vazio, { Carregando } from '../ui/Vazio'

const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const PESO = { alta: 0, media: 1, baixa: 2 } as const

export default function Hoje() {
  const { perfil } = useSessao()
  const { linhas, carregando, recarregar, atualizadoEm } = useOportunidades()
  const [abertaId, setAbertaId] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'todas' | 'alta'>('todas')
  const [ultimoDiagnostico, setUltimoDiagnostico] = useState<string | null | undefined>(undefined)
  const [girando, setGirando] = useState(false)

  useEffect(() => {
    supabase.from('diagnosticos').select('gerado_em').order('gerado_em', { ascending: false }).limit(1)
      .then(({ data }) => setUltimoDiagnostico(data?.[0]?.gerado_em ?? null))
  }, [])

  const abertas = useMemo(() => linhas.filter((l) => estaAberta(l.status))
    .sort((a, b) => PESO[a.urgencia] - PESO[b.urgencia] || +new Date(a.criado_em) - +new Date(b.criado_em)), [linhas])
  const lista = filtro === 'alta' ? abertas.filter((o) => o.urgencia === 'alta') : abertas

  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0)
  const noventa = Date.now() - 90 * 86_400_000
  const potencial = abertas.reduce((s, o) => s + (o.preco_mensal ?? 0), 0)
  const fechadasMes = linhas.filter((o) => o.status === 'fechou' && o.fechado_em && new Date(o.fechado_em) >= inicioMes)
  const recentes = linhas.filter((o) => +new Date(o.criado_em) >= noventa)
  const ganhas = recentes.filter((o) => o.status === 'fechou').length
  const decididas = ganhas + recentes.filter((o) => o.status === 'perdida').length

  const atualizar = async () => { setGirando(true); await recarregar(); setGirando(false) }
  const aberta = linhas.find((o) => o.id === abertaId)
  const primeiroNome = (perfil?.nome ?? '').replace(/\(.*?\)/g, '').trim().split(' ')[0]

  return (
    <>
      <Cabecalho
        titulo={`${saudacao()}${primeiroNome ? `, ${primeiroNome}` : ''}`}
        descricao={
          <span className="inline-flex flex-wrap items-center gap-x-2">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-sucesso" />Dados de {atualizadoEm ? atualizadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}</span>
            <span className="text-fraco">·</span>
            <button className="-my-2 inline-flex h-8 w-8 items-center justify-center rounded-md text-fraco hover:bg-elevada hover:text-texto" onClick={atualizar} aria-label="Atualizar dados">
              <RefreshCw size={13} className={girando ? 'animate-spin' : ''} />
            </button>
            <span className="basis-full sm:basis-auto">{ultimoDiagnostico === undefined ? '' : ultimoDiagnostico ? `Último diagnóstico ${relativo(ultimoDiagnostico)}` : 'Nenhum diagnóstico por IA gerado ainda'}</span>
          </span>
        }
      />

      <FaixaIndicadores itens={[
        { rotulo: 'Oportunidades abertas', valor: abertas.length, detalhe: `${abertas.filter((o) => o.urgencia === 'alta').length} de prioridade alta`, para: '/oportunidades?aba=abertas' },
        { rotulo: 'Valor potencial', valor: <>{reais(potencial)}<span className="text-sm font-normal text-fraco">/mês</span></>, detalhe: 'preço de tabela das abertas', tom: 'oportunidade', para: '/oportunidades?aba=abertas' },
        { rotulo: 'Fechadas no mês', valor: fechadasMes.length, detalhe: reais(fechadasMes.reduce((s, o) => s + (o.valor_fechado ?? 0), 0)), tom: 'sucesso', para: `/oportunidades?aba=fechou&mes=${new Date().toISOString().slice(0, 7)}` },
        { rotulo: 'Conversão', valor: decididas ? percentual(ganhas / decididas) : '—', detalhe: 'últimos 90 dias', para: '/relatorios' },
      ]} />

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold">Prioridades de hoje</h2>
            <p className="text-sm text-suave">Quem procurar primeiro, por prioridade.</p>
          </div>
          <div className="segmentado">
            <button aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas <span className="num text-fraco">{abertas.length}</span></button>
            <button aria-pressed={filtro === 'alta'} onClick={() => setFiltro('alta')}>Alta <span className="num text-fraco">{abertas.filter((o) => o.urgencia === 'alta').length}</span></button>
          </div>
        </div>
        <div className="painel overflow-hidden">
          {carregando ? <Carregando /> : lista.length === 0 ? (
            <Vazio titulo="Nenhuma oportunidade aberta" texto="Quando o diagnóstico encontrar algo para vender, aparece aqui." />
          ) : (
            <>
              <ListaOportunidades itens={lista.slice(0, 12)} aoAbrir={(o) => setAbertaId(o.id)} />
              {lista.length > 12 && (
                <Link to="/oportunidades" className="block border-t border-divisor px-4 py-3 text-center text-sm text-suave hover:bg-elevada/60 hover:text-texto">
                  Ver todas as {lista.length} oportunidades
                </Link>
              )}
            </>
          )}
        </div>
      </section>

      {aberta && <PainelOportunidade oportunidade={aberta} aoFechar={() => setAbertaId(null)} aoMudar={recarregar} />}
    </>
  )
}
