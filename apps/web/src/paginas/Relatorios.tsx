import { useEffect, useMemo, useState } from 'react'
import { List, X } from 'lucide-react'
import { useOportunidades } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import { supabase } from '../lib/supabase'
import type { Oportunidade, Origem, Urgencia } from '../lib/tipos'
import { estaAberta } from '../lib/tipos'
import { diasEntre, mesCurto, numero, percentual, reais, rotuloOrigem, rotuloUrgencia } from '../lib/formato'
import RoscaDrill, { type Metrica } from '../componentes/graficos/RoscaDrill'
import LinhaMensal, { type PontoMes } from '../componentes/graficos/LinhaMensal'
import Barras from '../componentes/graficos/Barras'
import { mapaDeCores, RAMPA_AZUL, SERIES } from '../componentes/graficos/cores'
import Cabecalho from '../ui/Cabecalho'
import FaixaIndicadores from '../ui/FaixaIndicadores'
import Vazio from '../ui/Vazio'
import DrillLista, { type Drill } from '../ui/DrillLista'

type Periodo = '30' | '90' | '180' | '365' | 'tudo'
const rotuloPeriodo: Record<Periodo, string> = { '30': '30d', '90': '90d', '180': '6m', '365': '12m', tudo: 'Tudo' }
const chaveMes = (d: string | Date) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` }
const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
const taxa = (ls: Oportunidade[]) => {
  const f = ls.filter((l) => l.status === 'fechou').length
  const d = f + ls.filter((l) => l.status === 'perdida').length
  return d ? f / d : NaN
}

function Secao({ titulo, descricao, children, className = '' }: { titulo: string; descricao?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`painel p-4 ${className}`}>
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {descricao && <p className="mb-3 mt-0.5 text-xs text-suave">{descricao}</p>}
      {!descricao && <div className="mb-3" />}
      {children}
    </section>
  )
}

export default function Relatorios() {
  const { linhas, carregando, erro, recarregar } = useOportunidades()
  const { perfil } = useSessao()
  const admin = perfil?.papel === 'admin'
  const [periodo, setPeriodo] = useState<Periodo>('180')
  const [vendedor, setVendedor] = useState('')
  const [origem, setOrigem] = useState<Origem | ''>('')
  const [mes, setMes] = useState<string | null>(null)
  const [metrica, setMetrica] = useState<Metrica>('valor')
  const [custoIA, setCustoIA] = useState<number | null>(null)
  const [drill, setDrill] = useState<Drill | null>(null)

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
  const base = useMemo(() => linhas.filter((l) => (!vendedor || l.vendedor === vendedor) && (!origem || l.origem === origem)), [linhas, vendedor, origem])
  const dentro = (d: string | null) => !!d && new Date(d) >= inicio && (!mes || chaveMes(d) === mes)
  // Drill: cada número abre a lista que o compõe (mesmos filtros da página).
  const daBase = (o: Oportunidade) => (!vendedor || o.vendedor === vendedor) && (!origem || o.origem === origem)
  const ehIdentificada = (o: Oportunidade) => daBase(o) && dentro(o.criado_em)
  const ehFechada = (o: Oportunidade) => daBase(o) && o.status === 'fechou' && dentro(o.fechado_em)
  const ehAberta = (o: Oportunidade) => daBase(o) && estaAberta(o.status)
  const abrir = (titulo: string, filtro: (o: Oportunidade) => boolean, link?: string) => setDrill({
    titulo, filtro, link,
    subtitulo: [`Período: ${rotuloPeriodo[periodo]}`, vendedor, origem && rotuloOrigem[origem], mes && pontos.find((p) => p.mes === mes)?.rotulo].filter(Boolean).join(' · '),
  })

  // Potencial (o que o Garimpo encontrou) × Realizado (o que virou venda).
  const identificadas = base.filter((l) => dentro(l.criado_em))
  const abertas = base.filter((l) => estaAberta(l.status))
  const potencialAberto = abertas.reduce((s, l) => s + (l.preco_mensal ?? 0), 0)
  const emNegociacao = abertas.filter((l) => l.status === 'negociacao')
  const fechadas = base.filter((l) => l.status === 'fechou' && dentro(l.fechado_em))
  const receita = fechadas.reduce((s, l) => s + (l.valor_fechado ?? 0), 0)
  const diasFechar = media(fechadas.map((l) => diasEntre(l.criado_em, l.fechado_em!)))

  const pontos: PontoMes[] = useMemo(() => {
    const ini = periodo === 'tudo' && base.length ? new Date(Math.min(...base.map((l) => +new Date(l.criado_em)))) : new Date(inicio)
    ini.setDate(1)
    const meses: PontoMes[] = []
    for (const d = new Date(ini); d <= new Date(); d.setMonth(d.getMonth() + 1)) meses.push({ mes: chaveMes(d), rotulo: mesCurto(d), valor: 0, criadas: 0, fechadas: 0 })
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

  const porProduto = useMemo(() => {
    const m = new Map<string, { n: number; fechadas: number }>()
    for (const l of identificadas) {
      const x = m.get(l.produto) ?? { n: 0, fechadas: 0 }
      x.n++; if (l.status === 'fechou') x.fechadas++
      m.set(l.produto, x)
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n)
  }, [identificadas])

  const contatadas = identificadas.filter((l) => l.contatado_em || l.status !== 'nova').length
  const ganhas = identificadas.filter((l) => l.status === 'fechou').length
  const etapas = [{ nome: 'Identificadas', valor: identificadas.length }, { nome: 'Contatadas', valor: contatadas }, { nome: 'Fechadas', valor: ganhas }]

  const porUrgencia = (['alta', 'media', 'baixa'] as Urgencia[]).map((u, i) => {
    const ls = identificadas.filter((l) => l.urgencia === u)
    return { nome: rotuloUrgencia[u], valor: taxa(ls) || 0, detalhe: `(${ls.length})`, cor: RAMPA_AZUL[4 - i * 2],
      aoClicar: () => abrir(`Prioridade ${rotuloUrgencia[u].toLowerCase()}`, (o: Oportunidade) => ehIdentificada(o) && o.urgencia === u, `/oportunidades?aba=todas&urgencia=${u}`) }
  })
  const coresOrigem = mapaDeCores(linhas.map((l) => rotuloOrigem[l.origem]))
  const porOrigem = (Object.keys(rotuloOrigem) as Origem[])
    .map((o) => { const ls = identificadas.filter((l) => l.origem === o); return { nome: rotuloOrigem[o], valor: taxa(ls) || 0, detalhe: `(${ls.length})`, cor: coresOrigem[rotuloOrigem[o]] ?? SERIES[0], n: ls.length,
      aoClicar: () => abrir(`Origem: ${rotuloOrigem[o]}`, (x: Oportunidade) => ehIdentificada(x) && x.origem === o, `/oportunidades?aba=todas&origem=${o}`) } })
    .filter((b) => b.n > 0)
  const alertaIA = porUrgencia[0].valor > 0 && porUrgencia[0].valor <= porUrgencia[2].valor

  const ranking = vendedores.map((v) => {
    const ls = base.filter((l) => l.vendedor === v)
    const fs = ls.filter((l) => l.status === 'fechou' && dentro(l.fechado_em))
    return {
      vendedor: v, fechado: fs.reduce((s, l) => s + (l.valor_fechado ?? 0), 0), vendas: fs.length,
      conversao: taxa(ls.filter((l) => dentro(l.criado_em))),
      abertas: ls.filter((l) => estaAberta(l.status)).length,
      paradas: ls.filter((l) => l.status === 'nova' && diasEntre(l.criado_em, new Date().toISOString()) > 7).length,
    }
  }).sort((a, b) => b.fechado - a.fechado)

  if (carregando) return <div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-superficie" />)}</div>
  if (erro) return <Vazio titulo="Não foi possível carregar os relatórios" texto={erro} />

  return (
    <>
      <Cabecalho titulo="Relatórios" descricao="O que o Garimpo encontrou e o que virou venda." />

      <div className="sticky top-14 z-10 -mx-4 mb-5 flex flex-wrap items-center gap-2 border-b border-divisor bg-fundo/90 px-4 py-2.5 backdrop-blur md:top-0 md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
        <div className="segmentado">
          {(Object.keys(rotuloPeriodo) as Periodo[]).map((p) => (
            <button key={p} aria-pressed={periodo === p} onClick={() => { setPeriodo(p); setMes(null) }}>{rotuloPeriodo[p]}</button>
          ))}
        </div>
        {admin && (
          <select className="campo w-auto" value={vendedor} onChange={(e) => setVendedor(e.target.value)} aria-label="Vendedor">
            <option value="">Todos os vendedores</option>
            {vendedores.map((v) => <option key={v}>{v}</option>)}
          </select>
        )}
        <select className="campo w-auto" value={origem} onChange={(e) => setOrigem(e.target.value as Origem | '')} aria-label="Origem">
          <option value="">Todas as origens</option>
          {(Object.keys(rotuloOrigem) as Origem[]).map((o) => <option key={o} value={o}>{rotuloOrigem[o]}</option>)}
        </select>
        {mes && (
          <span className="inline-flex h-8 items-center rounded-md bg-elevada text-sm">
            <button className="inline-flex h-8 items-center gap-1.5 px-2.5" onClick={() => abrir(`Mês: ${pontos.find((p) => p.mes === mes)?.rotulo}`, (o) => daBase(o) && (chaveMes(o.criado_em) === mes || (!!o.fechado_em && chaveMes(o.fechado_em) === mes)))}>
              <List size={13} className="text-fraco" /> {pontos.find((p) => p.mes === mes)?.rotulo}
            </button>
            <button className="inline-flex h-8 items-center pr-2.5" onClick={() => setMes(null)} aria-label="Limpar mês"><X size={13} className="text-fraco" /></button>
          </span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-oportunidade" /><span className="rotulo">Potencial</span></div>
          <FaixaIndicadores itens={[
            { rotulo: 'Identificadas', valor: identificadas.length, detalhe: 'no período', aoClicar: () => abrir('Oportunidades identificadas', ehIdentificada) },
            { rotulo: 'Valor potencial aberto', valor: <>{reais(potencialAberto)}<span className="text-sm font-normal text-fraco">/mês</span></>, detalhe: `${abertas.length} abertas`, tom: 'oportunidade', aoClicar: () => abrir('Oportunidades abertas', ehAberta, '/oportunidades?aba=abertas') },
            { rotulo: 'Em negociação', valor: emNegociacao.length, detalhe: `${reais(emNegociacao.reduce((s, l) => s + (l.preco_mensal ?? 0), 0))}/mês`, aoClicar: () => abrir('Em negociação', (o) => ehAberta(o) && o.status === 'negociacao', '/oportunidades?aba=negociacao') },
          ]} />
        </div>
        <div>
          <div className="mb-2 flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-sucesso" /><span className="rotulo">Realizado</span></div>
          <FaixaIndicadores itens={[
            { rotulo: 'Receita fechada', valor: reais(receita), detalhe: `${fechadas.length} vendas`, tom: 'sucesso', aoClicar: () => abrir('Vendas fechadas', ehFechada, '/oportunidades?aba=fechou') },
            { rotulo: 'Conversão', valor: percentual(taxa(identificadas)), detalhe: 'fechadas ÷ decididas', aoClicar: () => abrir('Decididas (fechadas e perdidas)', (o) => ehIdentificada(o) && (o.status === 'fechou' || o.status === 'perdida')) },
            { rotulo: 'Ticket médio', valor: fechadas.length ? reais(receita / fechadas.length) : '—', detalhe: Number.isFinite(diasFechar) ? `${numero(diasFechar)} dias até fechar` : '', aoClicar: () => abrir('Vendas fechadas', ehFechada) },
          ]} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <LinhaMensal titulo="Receita fechada por mês" subtitulo="Realizado · pela data do fechamento · clique num mês para ver as vendas"
          pontos={pontos} series={[{ chave: 'valor', nome: 'Receita', cor: SERIES[2] }]} formatar={reais} mesAtivo={mes} aoClicarMes={setMes}
          aoAbrirMes={(m, r) => abrir(`Vendas fechadas em ${r}`, (o) => daBase(o) && o.status === 'fechou' && !!o.fechado_em && chaveMes(o.fechado_em) === m)} />
        <LinhaMensal titulo="Identificadas × fechadas" subtitulo="Oportunidades por mês"
          pontos={pontos} series={[{ chave: 'criadas', nome: 'Identificadas', cor: SERIES[0] }, { chave: 'fechadas', nome: 'Fechadas', cor: SERIES[1] }]}
          formatar={(v) => String(Math.round(v))} mesAtivo={mes} aoClicarMes={setMes}
          aoAbrirMes={(m, r) => abrir(`${r}: identificadas e fechadas`, (o) => daBase(o) && (chaveMes(o.criado_em) === m || (o.status === 'fechou' && !!o.fechado_em && chaveMes(o.fechado_em) === m)))} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Secao titulo="Oportunidades por produto" descricao="Identificadas no período e quantas viraram venda." className="lg:col-span-2">
          {porProduto.length === 0 ? <p className="text-sm text-fraco">Sem dados no período.</p> : (
            <Barras barras={porProduto.map(([nome, x]) => ({ nome, valor: x.n, detalhe: `${x.fechadas} fechada(s)`, cor: SERIES[0],
              aoClicar: () => abrir(`Produto: ${nome}`, (o) => ehIdentificada(o) && o.produto === nome, `/oportunidades?aba=todas&produto=${encodeURIComponent(nome)}`) }))} formatar={(v) => String(v)} />
          )}
        </Secao>
        <Secao titulo="Funil" descricao="Das identificadas no período.">
          <Barras barras={etapas.map((e, i) => ({
            nome: e.nome, valor: e.valor, cor: RAMPA_AZUL[i * 2],
            aoClicar: () => abrir(`Funil: ${e.nome}`, [ehIdentificada, (o: Oportunidade) => ehIdentificada(o) && (!!o.contatado_em || o.status !== 'nova'), (o: Oportunidade) => ehIdentificada(o) && o.status === 'fechou'][i]),
            detalhe: i > 0 && etapas[i - 1].valor ? `(${percentual(e.valor / etapas[i - 1].valor)})` : undefined,
          }))} formatar={(v) => String(v)} />
        </Secao>
      </div>

      <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Detalhamento</h2>
        <div className="segmentado">
          <button aria-pressed={metrica === 'valor'} onClick={() => setMetrica('valor')}>Receita</button>
          <button aria-pressed={metrica === 'quantidade'} onClick={() => setMetrica('quantidade')}>Oportunidades</button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <RoscaDrill key={`o-${metrica}`} titulo="De onde vem" linhas={metrica === 'valor' ? fechadas : identificadas} todas={linhas} metrica={metrica} aoAbrirLista={(t, f) => abrir(t, f)}
          caminho={['origem', 'produto', admin ? 'vendedor' : 'cliente', 'cliente']} />
        <RoscaDrill key={`p-${metrica}`} titulo="O que vende" linhas={metrica === 'valor' ? fechadas : identificadas} todas={linhas} metrica={metrica} aoAbrirLista={(t, f) => abrir(t, f)}
          caminho={['produto', 'segmento', 'cliente']} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Secao titulo="Qualidade da recomendação" descricao='Conversão por prioridade. "Alta" precisa converter mais que "baixa".'>
          <Barras barras={porUrgencia} maximo={1} />
          {alertaIA && <p className="mt-3 border-l-2 border-oportunidade pl-3 text-xs text-suave">Prioridade alta não está convertendo mais que baixa. Revise as regras de priorização.</p>}
        </Secao>
        <Secao titulo="Conversão por origem" descricao="Qual fonte gera venda de verdade.">
          {porOrigem.length ? <Barras barras={porOrigem} maximo={1} /> : <p className="text-sm text-fraco">Sem dados no período.</p>}
        </Secao>
      </div>

      <section className="painel mt-4 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <h3 className="text-sm font-semibold">{admin ? 'Desempenho por vendedor' : 'Meu desempenho'}</h3>
          {admin && custoIA !== null && <span className="text-2xs text-fraco">Custo de IA no período: US$ {custoIA.toFixed(2)}</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-y border-divisor text-left text-2xs uppercase tracking-[0.06em] text-fraco">
              <tr><th className="px-4 py-2 font-medium">Vendedor</th><th className="px-4 py-2 text-right font-medium">Receita</th><th className="px-4 py-2 text-right font-medium">Vendas</th><th className="px-4 py-2 text-right font-medium">Conversão</th><th className="px-4 py-2 text-right font-medium">Abertas</th><th className="px-4 py-2 text-right font-medium">Paradas &gt; 7d</th></tr>
            </thead>
            <tbody className="divide-y divide-divisor">
              {ranking.map((r) => (
                <tr key={r.vendedor} className="cursor-pointer transition-colors hover:bg-elevada/60" tabIndex={0}
                  onClick={() => abrir(`Vendedor: ${r.vendedor}`, (o) => ehIdentificada(o) && o.vendedor === r.vendedor, `/oportunidades?aba=todas&vendedor=${encodeURIComponent(r.vendedor)}`)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLElement).click()}>
                  <td className="px-4 py-2.5">{r.vendedor}</td>
                  {([
                    [reais(r.fechado), '', 'Vendas fechadas', (o: Oportunidade) => ehFechada(o)],
                    [r.vendas, 'text-suave', 'Vendas fechadas', (o: Oportunidade) => ehFechada(o)],
                    [percentual(r.conversao), 'text-suave', 'Decididas', (o: Oportunidade) => ehIdentificada(o) && (o.status === 'fechou' || o.status === 'perdida')],
                    [r.abertas, 'text-suave', 'Abertas', (o: Oportunidade) => ehAberta(o)],
                    [r.paradas, r.paradas ? 'text-atencao' : 'text-fraco', 'Paradas há mais de 7 dias', (o: Oportunidade) => daBase(o) && o.status === 'nova' && diasEntre(o.criado_em, new Date().toISOString()) > 7],
                  ] as const).map(([valor, cor, nome, f], i) => (
                    <td key={i} className={`num p-0 text-right ${cor}`}>
                      <button className="w-full px-4 py-2.5 text-right hover:underline" onClick={(e) => { e.stopPropagation(); abrir(`${r.vendedor}: ${nome.toLowerCase()}`, (o) => o.vendedor === r.vendedor && f(o)) }}>{valor}</button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {drill && <DrillLista drill={drill} linhas={linhas} aoFechar={() => setDrill(null)} aoMudar={recarregar} />}
    </>
  )
}
