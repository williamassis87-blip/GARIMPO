import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useOportunidades } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import type { Origem, Status, Urgencia } from '../lib/tipos'
import { estaAberta } from '../lib/tipos'
import { mesCurto, reais, rotuloOrigem, rotuloStatus, rotuloUrgencia } from '../lib/formato'
import Cabecalho from '../ui/Cabecalho'
import ListaOportunidades from '../ui/ListaOportunidades'
import PainelOportunidade from '../ui/PainelOportunidade'
import Vazio, { Carregando } from '../ui/Vazio'

type Aba = 'abertas' | Status | 'todas'
const ABAS: Aba[] = ['abertas', 'nova', 'contatado', 'negociacao', 'fechou', 'perdida', 'todas']
const rotuloAba = (a: Aba) => (a === 'abertas' ? 'Abertas' : a === 'todas' ? 'Todas' : rotuloStatus[a])

export default function Oportunidades() {
  const { linhas, carregando, recarregar } = useOportunidades()
  const { perfil } = useSessao()
  // Filtros vindos do endereço (drill de Hoje, Relatórios e Carteira).
  const [params, setParams] = useSearchParams()
  const [aba, setAba] = useState<Aba>((params.get('aba') as Aba) || 'abertas')
  const [busca, setBusca] = useState('')
  const [origem, setOrigem] = useState<Origem | ''>((params.get('origem') as Origem) || '')
  const [urgencia, setUrgencia] = useState<Urgencia | ''>((params.get('urgencia') as Urgencia) || '')
  const [vendedor, setVendedor] = useState(params.get('vendedor') ?? '')
  const [produto, setProduto] = useState(params.get('produto') ?? '')
  const [mes, setMes] = useState(params.get('mes') ?? '')
  useEffect(() => {
    setAba((params.get('aba') as Aba) || 'abertas'); setOrigem((params.get('origem') as Origem) || '')
    setUrgencia((params.get('urgencia') as Urgencia) || ''); setVendedor(params.get('vendedor') ?? '')
    setProduto(params.get('produto') ?? ''); setMes(params.get('mes') ?? '')
  }, [params])
  const limparChip = (chave: 'produto' | 'mes') => { const n = new URLSearchParams(params); n.delete(chave); setParams(n, { replace: true }) }
  const chaveMes = (d: string | null) => (d ? d.slice(0, 7) : '')
  const [abertaId, setAbertaId] = useState<string | null>(null)

  const vendedores = useMemo(() => [...new Set(linhas.map((l) => l.vendedor))].sort(), [linhas])
  const naAba = (s: Status, a: Aba) => a === 'todas' || (a === 'abertas' ? estaAberta(s) : s === a)
  const termo = busca.trim().toLowerCase()
  const filtradas = linhas.filter((l) =>
    naAba(l.status, aba) && (!origem || l.origem === origem) && (!urgencia || l.urgencia === urgencia) &&
    (!vendedor || l.vendedor === vendedor) && (!produto || l.produto === produto) &&
    (!mes || chaveMes(l.status === 'fechou' ? l.fechado_em : l.criado_em) === mes) &&
    (!termo || `${l.cliente} ${l.produto}`.toLowerCase().includes(termo)))
  const contagem = (a: Aba) => linhas.filter((l) => naAba(l.status, a)).length
  const totalPotencial = filtradas.filter((l) => estaAberta(l.status)).reduce((s, l) => s + (l.preco_mensal ?? 0), 0)
  const totalFechado = filtradas.reduce((s, l) => s + (l.status === 'fechou' ? l.valor_fechado ?? 0 : 0), 0)
  const aberta = linhas.find((o) => o.id === abertaId)

  return (
    <>
      <Cabecalho titulo="Oportunidades" descricao="Do primeiro contato ao fechamento. Toque numa linha para ver o porquê e agir." />

      <div className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex min-w-max gap-1 border-b border-divisor" role="tablist">
          {ABAS.map((a) => (
            <button key={a} role="tab" aria-selected={aba === a} onClick={() => setAba(a)}
              className={`-mb-px flex h-10 items-center gap-1.5 border-b-2 px-3 text-sm transition-colors ${aba === a ? 'border-texto font-medium text-texto' : 'border-transparent text-suave hover:text-texto'}`}>
              {rotuloAba(a)} <span className="num text-xs text-fraco">{contagem(a)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
        <label className="relative col-span-2 md:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fraco" />
          <input className="campo pl-9" placeholder="Buscar cliente ou produto" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        <select className="campo md:w-auto" value={urgencia} onChange={(e) => setUrgencia(e.target.value as Urgencia | '')} aria-label="Prioridade">
          <option value="">Prioridade</option>
          {(Object.keys(rotuloUrgencia) as Urgencia[]).map((u) => <option key={u} value={u}>{rotuloUrgencia[u]}</option>)}
        </select>
        <select className="campo md:w-auto" value={origem} onChange={(e) => setOrigem(e.target.value as Origem | '')} aria-label="Origem">
          <option value="">Origem</option>
          {(Object.keys(rotuloOrigem) as Origem[]).map((o) => <option key={o} value={o}>{rotuloOrigem[o]}</option>)}
        </select>
        {(produto || mes) && (
          <div className="col-span-2 flex flex-wrap gap-2">
            {produto && <button onClick={() => limparChip('produto')} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-elevada px-3 text-sm md:h-8">Produto: {produto} <X size={13} className="text-fraco" /></button>}
            {mes && <button onClick={() => limparChip('mes')} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-elevada px-3 text-sm md:h-8">Mês: {mesCurto(new Date(`${mes}-15`))} <X size={13} className="text-fraco" /></button>}
          </div>
        )}
        {perfil?.papel === 'admin' && (
          <select className="campo col-span-2 md:w-auto" value={vendedor} onChange={(e) => setVendedor(e.target.value)} aria-label="Vendedor">
            <option value="">Todos os vendedores</option>
            {vendedores.map((v) => <option key={v}>{v}</option>)}
          </select>
        )}
      </div>

      <div className="painel overflow-hidden">
        <div className="hidden items-center gap-3 border-b border-divisor px-4 py-2 text-2xs uppercase tracking-[0.06em] text-fraco md:flex">
          <span className="w-16">Prioridade</span><span className="flex-1">Cliente · produto</span>
          <span className="hidden w-28 text-right lg:block">Valor</span><span className="w-32">Status</span><span className="w-4" />
        </div>
        {carregando ? <Carregando /> : filtradas.length === 0 ? (
          <Vazio titulo="Nada por aqui" texto="Nenhuma oportunidade com esses filtros." />
        ) : <ListaOportunidades itens={filtradas} aoAbrir={(o) => setAbertaId(o.id)} />}
        {!carregando && filtradas.length > 0 && (
          <div className="flex flex-wrap justify-between gap-2 border-t border-divisor px-4 py-2.5 text-xs text-suave">
            <span>{filtradas.length} oportunidade(s)</span>
            <span className="num">
              {totalPotencial > 0 && <>Potencial <span className="text-oportunidade">{reais(totalPotencial)}/mês</span></>}
              {totalPotencial > 0 && totalFechado > 0 && ' · '}
              {totalFechado > 0 && <>Fechado <span className="text-sucesso">{reais(totalFechado)}</span></>}
            </span>
          </div>
        )}
      </div>

      {aberta && <PainelOportunidade oportunidade={aberta} aoFechar={() => setAbertaId(null)} aoMudar={recarregar} />}
    </>
  )
}
