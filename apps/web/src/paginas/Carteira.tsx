import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Search, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOportunidades } from '../lib/dados'
import { diagnosticarCarteira } from '../lib/diagnostico'
import { estaAberta } from '../lib/tipos'
import { reais, relativo } from '../lib/formato'
import Cabecalho from '../ui/Cabecalho'
import Vazio, { Carregando } from '../ui/Vazio'
import DrillLista, { type Drill } from '../ui/DrillLista'

interface Cliente {
  id: string; nome: string; cidade: string | null; bairro: string | null; segmento: string | null
  valor_mensal: number | null
  assinaturas: { produto: string; ativo: boolean }[]
}
type Filtro = 'todos' | 'com' | 'sem_diag'

export default function Carteira() {
  const navegar = useNavigate()
  const { perfil } = useSessao()
  const { linhas, recarregar } = useOportunidades()
  const [drill, setDrill] = useState<Drill | null>(null)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [lacunas, setLacunas] = useState<Record<string, string[]>>({})
  const [interacao, setInteracao] = useState<Record<string, string>>({})
  const [diagnosticados, setDiagnosticados] = useState<Set<string>>(new Set())
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [segmento, setSegmento] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [progresso, setProgresso] = useState<{ feitos: number; total: number; erros: string[] } | null>(null)

  useEffect(() => {
    ;(async () => {
      const [{ data: cs }, { data: ls }, { data: cv }, { data: dg }] = await Promise.all([
        supabase.from('clientes').select('id, nome, cidade, bairro, segmento, valor_mensal, assinaturas(produto, ativo)').order('nome'),
        supabase.from('lacunas').select('cliente_id, produto'),
        supabase.from('conversas').select('cliente_id, encerrado_em'),
        supabase.from('diagnosticos').select('cliente_id'),
      ])
      const mapa: Record<string, string[]> = {}
      for (const l of ls ?? []) (mapa[l.cliente_id] ??= []).push(l.produto)
      const ult: Record<string, string> = {}
      for (const c of cv ?? []) if (c.encerrado_em && (!ult[c.cliente_id] || c.encerrado_em > ult[c.cliente_id])) ult[c.cliente_id] = c.encerrado_em
      setClientes((cs ?? []) as Cliente[]); setLacunas(mapa); setInteracao(ult)
      setDiagnosticados(new Set((dg ?? []).map((d) => d.cliente_id)))
      setCarregando(false)
    })()
  }, [])

  // Última interação = conversa de suporte ou movimentação de oportunidade, o que for mais recente.
  const porCliente = useMemo(() => {
    const m: Record<string, { abertas: number; ultima?: string }> = {}
    for (const o of linhas) {
      const x = (m[o.cliente_id] ??= { abertas: 0 })
      if (estaAberta(o.status)) x.abertas++
      if (!x.ultima || o.atualizado_em > x.ultima) x.ultima = o.atualizado_em
    }
    return m
  }, [linhas])
  const ultimaInteracao = (id: string) => [interacao[id], porCliente[id]?.ultima].filter(Boolean).sort().pop()

  const segmentos = useMemo(() => [...new Set(clientes.map((c) => c.segmento).filter(Boolean) as string[])].sort(), [clientes])
  const termo = busca.trim().toLowerCase()
  const filtrados = clientes.filter((c) =>
    (!termo || `${c.nome} ${c.cidade} ${c.bairro} ${c.segmento}`.toLowerCase().includes(termo)) &&
    (!segmento || c.segmento === segmento) &&
    (filtro === 'todos' || (filtro === 'com' ? (porCliente[c.id]?.abertas ?? 0) > 0 : !diagnosticados.has(c.id))))

  const rodarCarteira = async () => {
    if (!window.confirm(`Gerar diagnóstico por IA para ${clientes.length} clientes? Cada análise tem custo de IA.`)) return
    setProgresso({ feitos: 0, total: clientes.length, erros: [] })
    await diagnosticarCarteira(clientes.map((c) => c.id), (feitos, erros) => setProgresso({ feitos, total: clientes.length, erros: [...erros] }))
  }
  const rodando = !!progresso && progresso.feitos < progresso.total

  return (
    <>
      <Cabecalho titulo="Carteira" descricao={`${clientes.length} clientes · ${Object.values(porCliente).filter((x) => x.abertas > 0).length} com oportunidade aberta`}
        acoes={perfil?.papel === 'admin' && (
          <button className="btn-secundario" onClick={rodarCarteira} disabled={rodando}>
            <Sparkles size={14} className="text-oportunidade" /> {rodando ? `Analisando ${progresso!.feitos}/${progresso!.total}` : 'Diagnosticar carteira'}
          </button>
        )} />

      {progresso && !rodando && (
        <p className={`mb-4 text-sm ${progresso.erros.length ? 'text-atencao' : 'text-sucesso'}`}>
          Diagnóstico concluído: {progresso.total - progresso.erros.length} ok{progresso.erros.length ? `, ${progresso.erros.length} com erro — ${progresso.erros[0]}` : ''}.
        </p>
      )}

      <div className="mb-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
        <label className="relative col-span-2 md:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fraco" />
          <input className="campo pl-9" placeholder="Buscar por nome, cidade, bairro" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        <div className="segmentado col-span-2 w-full md:w-auto [&>button]:flex-1">
          <button aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</button>
          <button aria-pressed={filtro === 'com'} onClick={() => setFiltro('com')}>Com oportunidade</button>
          <button aria-pressed={filtro === 'sem_diag'} onClick={() => setFiltro('sem_diag')}>Sem diagnóstico</button>
        </div>
        <select className="campo col-span-2 md:w-auto" value={segmento} onChange={(e) => setSegmento(e.target.value)} aria-label="Segmento">
          <option value="">Todos os segmentos</option>
          {segmentos.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="painel overflow-hidden">
        <div className="hidden items-center gap-4 border-b border-divisor px-4 py-2 text-2xs uppercase tracking-[0.06em] text-fraco md:flex">
          <span className="flex-1">Cliente</span><span className="w-56">Contratados</span><span className="w-24 text-right">Não possui</span>
          <span className="w-24 text-right">Oportunid.</span><span className="w-28">Última interação</span><span className="w-24 text-right">Mensal</span><span className="w-4" />
        </div>
        {carregando ? <Carregando /> : filtrados.length === 0 ? <Vazio titulo="Nenhum cliente encontrado" texto="Ajuste a busca ou os filtros." /> : (
          <ul className="divide-y divide-divisor">
            {filtrados.map((c) => {
              const tem = c.assinaturas.filter((a) => a.ativo).map((a) => a.produto)
              const falta = lacunas[c.id]?.length ?? 0
              const abertas = porCliente[c.id]?.abertas ?? 0
              const ultima = ultimaInteracao(c.id)
              return (
                <li key={c.id} className="relative">
                  {/* Link de fundo para a ficha; o número de oportunidades é um botão próprio por cima (sem botão dentro de botão). */}
                  <button className="absolute inset-0 z-0 w-full transition-colors hover:bg-elevada/60" onClick={() => navegar(`/carteira/${c.id}`)} aria-label={`Abrir ${c.nome}`} />
                  <div className="linha group pointer-events-none relative z-10 md:gap-4 hover:bg-transparent">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{c.nome}</div>
                      <div className="truncate text-xs text-fraco">{[c.segmento, c.bairro, c.cidade].filter(Boolean).join(' · ')}</div>
                      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-suave md:hidden">
                        <span>{tem.length} contratados</span><span>{falta} não possui</span>
                        {abertas > 0 && <button className="pointer-events-auto text-oportunidade underline-offset-2 hover:underline" onClick={() => setDrill({ titulo: `${c.nome}: oportunidades abertas`, filtro: (o) => o.cliente_id === c.id && estaAberta(o.status) })}>{abertas} oportunidade(s)</button>}
                      </div>
                    </div>
                    <div className="hidden w-56 truncate text-sm text-suave md:block" title={tem.join(', ')}>{tem.join(', ') || '—'}</div>
                    <div className="num hidden w-24 text-right text-sm text-suave md:block">{falta}</div>
                    <div className={`num hidden w-24 text-right text-sm md:block ${abertas ? 'font-medium text-oportunidade' : 'text-fraco'}`}>
                      {abertas ? <button className="pointer-events-auto rounded px-1.5 py-0.5 hover:bg-oportunidade/10 hover:underline" aria-label={`Ver ${abertas} oportunidades de ${c.nome}`}
                        onClick={() => setDrill({ titulo: `${c.nome}: oportunidades abertas`, filtro: (o) => o.cliente_id === c.id && estaAberta(o.status), link: `/carteira/${c.id}` })}>{abertas}</button> : '—'}
                    </div>
                    <div className="hidden w-28 text-sm text-suave md:block">{relativo(ultima)}</div>
                    <div className="num hidden w-24 text-right text-sm md:block">{c.valor_mensal ? reais(c.valor_mensal) : '—'}</div>
                    <ChevronRight size={16} className="shrink-0 text-fraco" />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {drill && <DrillLista drill={drill} linhas={linhas} aoFechar={() => setDrill(null)} aoMudar={recarregar} />}
    </>
  )
}
