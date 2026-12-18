import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { useOportunidades } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import { supabase } from '../lib/supabase'
import type { LinhaRelatorio, Origem, Urgencia } from '../lib/tipos'
import { diasEntre, mesCurto, numero, percentual, reais, rotuloOrigem, rotuloUrgencia } from '../lib/formato'
import RoscaDrill, { type Metrica } from '../componentes/graficos/RoscaDrill'
import LinhaMensal, { type PontoMes } from '../componentes/graficos/LinhaMensal'
import Barras from '../componentes/graficos/Barras'
import { mapaDeCores, RAMPA_AZUL, SERIES } from '../componentes/graficos/cores'

type Periodo = '30' | '90' | '180' | '365' | 'tudo'
const rotuloPeriodo: Record<Periodo, string> = { '30': '30 dias', '90': '90 dias', '180': '6 meses', '365': '12 meses', tudo: 'Tudo' }

const chaveMes = (d: string | Date) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` }
const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
const taxa = (ls: LinhaRelatorio[]) => {
  const fechou = ls.filter((l) => l.status === 'fechou').length
  const decididas = fechou + ls.filter((l) => l.status === 'perdida').length
  return decididas ? fechou / decididas : NaN
}

export default function Relatorios() {
  const { linhas, carregando, erro } = useOportunidades()
  const { perfil } = useSessao()
  const admin = perfil?.papel === 'admin'
  const [periodo, setPeriodo] = useState<Periodo>('180')
  const [vendedor, setVendedor] = useState('')
  const [origem, setOrigem] = useState<Origem | ''>('')
  const [mes, setMes] = useState<string | null>(null)
  const [metrica, setMetrica] = useState<Metrica>('valor')
  const [custoIA, setCustoIA] = useState<number | null>(null)

  // Janela de datas do período
  const inicio = useMemo(() => {
    if (periodo === 'tudo') return new Date(0)
    const d = new Date(); d.setDate(d.getDate() - Number(periodo)); d.setHours(0, 0, 0, 0); return d
  }, [periodo])

  useEffect(() => {
    if (!admin) return
    supabase.from('uso_ia').select('custo_estimado').gte('criado_em', inicio.toISOString())
      .then(({ data }) => setCustoIA((data ?? []).reduce((s, r) => s + Number(r.custo_estimado), 0)))
  }, [admin, inicio])

  const vendedores = useMemo(() => [...new Set(linhas.map((l) => l.vendedor))].sort(), [linhas])

  // Filtros de dimensão (não temporais)
  const base = useMemo(() => linhas.filter((l) => (!vendedor || l.vendedor === vendedor) && (!origem || l.origem === origem)), [linhas, vendedor, origem])

  // Referência temporal: contagens pela criação; valores pelo fechamento.
  const dentro = (d: string | null) => !!d && new Date(d) >= inicio && (!mes || chaveMes(d) === mes)
  const criadas = base.filter((l) => dentro(l.criado_em))
  const fechadas = base.filter((l) => l.status === 'fechou' && dentro(l.fechado_em))
  const valorFechado = fechadas.reduce((s, l) => s + (l.valor_fechado ?? 0), 0)
  const ticket = fechadas.length ? valorFechado / fechadas.length : NaN
  const diasContato = media(criadas.filter((l) => l.contatado_em).map((l) => diasEntre(l.criado_em, l.contatado_em!)))
  const diasFechar = media(fechadas.map((l) => diasEntre(l.criado_em, l.fechado_em!)))
  const paradas = base.filter((l) => l.status === 'nova' && diasEntre(l.criado_em, new Date().toISOString()) > 7).length

  // Série mensal
  const pontos: PontoMes[] = useMemo(() => {
    const ini = periodo === 'tudo' && base.length ? new Date(Math.min(...base.map((l) => +new Date(l.criado_em)))) : new Date(inicio)
    ini.setDate(1)
    const meses: PontoMes[] = []
    for (const d = new Date(ini); d <= new Date(); d.setMonth(d.getMonth() + 1)) {
      meses.push({ mes: chaveMes(d), rotulo: mesCurto(d), valor: 0, criadas: 0, fechadas: 0 })
    }
    const idx = Object.fromEntries(meses.map((m, i) => [m.mes, i]))
    for (const l of base) {
      const c = idx[chaveMes(l.criado_em)]
      if (c !== undefined) (meses[c].criadas as number)++
      if (l.status === 'fechou' && l.fechado_em) {
        const f = idx[chaveMes(l.fechado_em)]
        if (f !== undefined) { (meses[f].fechadas as number)++; (meses[f].valor as number) += l.valor_fechado ?? 0 }
      }
    }
    return meses
  }, [base, inicio, periodo])

  // Funil (coorte criada no recorte)
  const contatadas = criadas.filter((l) => l.contatado_em || l.status !== 'nova').length
  const ganhas = criadas.filter((l) => l.status === 'fechou').length
  const etapas = [
    { nome: 'Criadas', valor: criadas.length },
    { nome: 'Contatadas', valor: contatadas },
    { nome: 'Fechadas', valor: ganhas },
  ]

  // Qualidade da IA: conversão por urgência e por origem
  const porUrgencia = (['alta', 'media', 'baixa'] as Urgencia[]).map((u, i) => {
    const ls = criadas.filter((l) => l.urgencia === u)
    return { nome: rotuloUrgencia[u], valor: taxa(ls) || 0, detalhe: `(${ls.length})`, cor: RAMPA_AZUL[4 - i * 2] }
  })
  const coresOrigem = mapaDeCores(linhas.map((l) => rotuloOrigem[l.origem]))
  const porOrigem = (Object.keys(rotuloOrigem) as Origem[])
    .map((o) => { const ls = criadas.filter((l) => l.origem === o); return { nome: rotuloOrigem[o], valor: taxa(ls) || 0, detalhe: `(${ls.length})`, cor: coresOrigem[rotuloOrigem[o]] ?? SERIES[0], n: ls.length } })
    .filter((b) => b.n > 0)
  const alertaIA = porUrgencia[0].valor > 0 && porUrgencia[0].valor <= porUrgencia[2].valor

  // Ranking de vendedores
  const ranking = vendedores.map((v) => {
    const ls = base.filter((l) => l.vendedor === v)
    const fs = ls.filter((l) => l.status === 'fechou' && dentro(l.fechado_em))
    return {
      vendedor: v,
      fechado: fs.reduce((s, l) => s + (l.valor_fechado ?? 0), 0),
      vendas: fs.length,
      conversao: taxa(ls.filter((l) => dentro(l.criado_em))),
      abertas: ls.filter((l) => l.status === 'nova' || l.status === 'contatado').length,
      paradas: ls.filter((l) => l.status === 'nova' && diasEntre(l.criado_em, new Date().toISOString()) > 7).length,
    }
  }).sort((a, b) => b.fechado - a.fechado)

  const linhasRosca = metrica === 'valor' ? fechadas : criadas

  const kpis = [
    { rotulo: 'R$ fechado', valor: reais(valorFechado), sub: `${fechadas.length} vendas` },
    { rotulo: 'Conversão', valor: percentual(taxa(criadas)), sub: 'fechadas ÷ decididas' },
    { rotulo: 'Ticket médio', valor: Number.isFinite(ticket) ? reais(ticket) : '—', sub: 'por venda' },
    { rotulo: 'Até o 1º contato', valor: Number.isFinite(diasContato) ? `${numero(diasContato)} d` : '—', sub: 'média' },
    { rotulo: 'Até fechar', valor: Number.isFinite(diasFechar) ? `${numero(diasFechar)} d` : '—', sub: 'média' },
    admin
      ? { rotulo: 'Custo de IA', valor: custoIA !== null ? `US$ ${custoIA.toFixed(2)}` : '—', sub: 'no período (estimado)' }
      : { rotulo: 'Paradas > 7 dias', valor: String(paradas), sub: 'sem contato' },
  ]

  if (carregando) return <p className="text-slate-500">Carregando…</p>
  if (erro) return <p className="text-red-600">Erro ao carregar: {erro}</p>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>
          <p className="text-sm text-slate-500">Conversão e resultado das oportunidades do Garimpo.</p>
        </div>
      </div>

      {/* Filtros: uma linha acima de todos os gráficos */}
      <div className="sticky top-12 z-[5] -mx-4 flex flex-wrap items-center gap-2 bg-slate-50/95 px-4 py-2 backdrop-blur md:top-0">
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
          {(Object.keys(rotuloPeriodo) as Periodo[]).map((p) => (
            <button key={p} onClick={() => { setPeriodo(p); setMes(null) }}
              className={`rounded-md px-2.5 py-1 ${periodo === p ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{rotuloPeriodo[p]}</button>
          ))}
        </div>
        {admin && (
          <select className="campo" value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
            <option value="">Todos os vendedores</option>
            {vendedores.map((v) => <option key={v}>{v}</option>)}
          </select>
        )}
        <select className="campo" value={origem} onChange={(e) => setOrigem(e.target.value as Origem | '')}>
          <option value="">Todas as origens</option>
          {(Object.keys(rotuloOrigem) as Origem[]).map((o) => <option key={o} value={o}>{rotuloOrigem[o]}</option>)}
        </select>
        {mes && (
          <button onClick={() => setMes(null)} className="selo gap-1 bg-slate-900 py-1 text-white">
            Mês: {pontos.find((p) => p.mes === mes)?.rotulo} <X size={12} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.rotulo} className="cartao">
            <div className="text-xs font-medium text-slate-500">{k.rotulo}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">{k.valor}</div>
            <div className="text-[11px] text-slate-500">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <LinhaMensal titulo="R$ fechado por mês" subtitulo="Métrica principal · pela data do fechamento"
          pontos={pontos} series={[{ chave: 'valor', nome: 'R$ fechado', cor: SERIES[0] }]}
          formatar={reais} mesAtivo={mes} aoClicarMes={setMes} />
        <LinhaMensal titulo="Criadas × fechadas" subtitulo="Oportunidades por mês"
          pontos={pontos} series={[{ chave: 'criadas', nome: 'Criadas', cor: SERIES[0] }, { chave: 'fechadas', nome: 'Fechadas', cor: SERIES[1] }]}
          formatar={(v) => String(Math.round(v))} mesAtivo={mes} aoClicarMes={setMes} />
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Detalhamento</h2>
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
          <button onClick={() => setMetrica('valor')} className={`rounded-md px-2.5 py-1 ${metrica === 'valor' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>R$ fechado</button>
          <button onClick={() => setMetrica('quantidade')} className={`rounded-md px-2.5 py-1 ${metrica === 'quantidade' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>Oportunidades</button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <RoscaDrill key={`o-${metrica}`} titulo="De onde vem" linhas={linhasRosca} todas={linhas} metrica={metrica}
          caminho={['origem', 'produto', admin ? 'vendedor' : 'cliente', 'cliente']} />
        <RoscaDrill key={`p-${metrica}`} titulo="O que vende" linhas={linhasRosca} todas={linhas} metrica={metrica}
          caminho={['produto', 'segmento', 'cliente']} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="cartao">
          <h3 className="mb-3 font-semibold">Funil de conversão</h3>
          <Barras barras={etapas.map((e, i) => ({
            nome: e.nome, valor: e.valor, cor: RAMPA_AZUL[i * 2],
            detalhe: i > 0 && etapas[i - 1].valor ? `(${percentual(e.valor / etapas[i - 1].valor)} da etapa anterior)` : undefined,
          }))} formatar={(v) => String(v)} />
        </div>
        <div className="cartao">
          <h3 className="font-semibold">Qualidade da IA</h3>
          <p className="mb-3 text-xs text-slate-500">Conversão por urgência. "Alta" precisa converter mais que "baixa".</p>
          <Barras barras={porUrgencia} maximo={1} />
          {alertaIA && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">⚠️ Urgência alta não converte mais que baixa: revisar as regras de priorização.</p>}
        </div>
        <div className="cartao">
          <h3 className="font-semibold">Conversão por origem</h3>
          <p className="mb-3 text-xs text-slate-500">Qual fonte gera venda de verdade.</p>
          <Barras barras={porOrigem} maximo={1} />
        </div>
      </div>

      <div className="cartao overflow-x-auto p-0">
        <h3 className="p-4 pb-2 font-semibold">{admin ? 'Ranking de vendedores' : 'Meu desempenho'}</h3>
        <table className="w-full text-sm">
          <thead className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-3">Vendedor</th><th className="p-3 text-right">R$ fechado</th><th className="p-3 text-right">Vendas</th><th className="p-3 text-right">Conversão</th><th className="p-3 text-right">Abertas</th><th className="p-3 text-right">Paradas &gt; 7d</th></tr>
          </thead>
          <tbody>
            {ranking.map((r) => (
              <tr key={r.vendedor} className="border-b border-slate-100">
                <td className="p-3 font-medium">{r.vendedor}</td>
                <td className="p-3 text-right tabular-nums">{reais(r.fechado)}</td>
                <td className="p-3 text-right tabular-nums">{r.vendas}</td>
                <td className="p-3 text-right tabular-nums">{percentual(r.conversao)}</td>
                <td className="p-3 text-right tabular-nums">{r.abertas}</td>
                <td className={`p-3 text-right tabular-nums ${r.paradas ? 'font-medium text-red-600' : ''}`}>{r.paradas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
