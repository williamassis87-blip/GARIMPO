import { useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ChevronRight, List } from 'lucide-react'
import type { LinhaRelatorio } from '../../lib/tipos'
import { percentual, reais, rotuloOrigem, rotuloUrgencia } from '../../lib/formato'
import { mapaDeCores, OUTROS, SUPERFICIE } from './cores'

export type Dimensao = 'origem' | 'produto' | 'vendedor' | 'urgencia' | 'segmento' | 'cliente'
export type Metrica = 'valor' | 'quantidade'

const rotuloDim: Record<Dimensao, string> = {
  origem: 'Origem', produto: 'Produto', vendedor: 'Vendedor', urgencia: 'Urgência', segmento: 'Segmento', cliente: 'Cliente',
}
const valorDim = (l: LinhaRelatorio, d: Dimensao): string => {
  if (d === 'origem') return rotuloOrigem[l.origem]
  if (d === 'urgencia') return rotuloUrgencia[l.urgencia]
  return (l[d] as string | null) ?? '—'
}

interface Fatia { nome: string; valor: number; cor: string; drill: boolean; outros?: string[] }

/**
 * Rosca com drill-down: clique numa fatia (ou na legenda) para descer um nível no caminho.
 * O último nível vira lista. Breadcrumb para voltar.
 */
export default function RoscaDrill({ titulo, linhas, todas, caminho, metrica, aoAbrirLista }: {
  titulo: string
  linhas: LinhaRelatorio[]
  todas: LinhaRelatorio[]
  caminho: Dimensao[]
  metrica: Metrica
  /** Drill até a lista: recebe título e filtro das oportunidades do recorte. */
  aoAbrirLista?: (titulo: string, filtro: (o: LinhaRelatorio) => boolean) => void
}) {
  const [filtros, setFiltros] = useState<string[]>([])
  const nivel = filtros.length
  const dim = caminho[Math.min(nivel, caminho.length - 1)]

  const doNivel = useMemo(
    () => linhas.filter((l) => filtros.every((f, i) => valorDim(l, caminho[i]) === f)),
    [linhas, filtros, caminho],
  )
  // Cores estáveis: calculadas sobre todos os dados, não sobre o recorte.
  const cores = useMemo(() => mapaDeCores(todas.map((l) => valorDim(l, dim))), [todas, dim])

  const fatias: Fatia[] = useMemo(() => {
    const soma = new Map<string, number>()
    for (const l of doNivel) {
      const v = metrica === 'valor' ? l.valor_fechado ?? 0 : 1
      if (v) soma.set(valorDim(l, dim), (soma.get(valorDim(l, dim)) ?? 0) + v)
    }
    const ordenadas = [...soma.entries()].sort((a, b) => b[1] - a[1])
    const podeDescer = nivel < caminho.length - 1
    const topo = ordenadas.length > 8 ? ordenadas.slice(0, 7) : ordenadas
    const res: Fatia[] = topo.map(([nome, valor]) => ({ nome, valor, cor: cores[nome] ?? OUTROS, drill: podeDescer }))
    if (ordenadas.length > 8) {
      res.push({ nome: 'Outros', valor: ordenadas.slice(7).reduce((s, [, v]) => s + v, 0), cor: OUTROS, drill: false, outros: ordenadas.slice(7).map(([n]) => n) })
    }
    return res
  }, [doNivel, dim, metrica, cores, nivel, caminho.length])

  const total = fatias.reduce((s, f) => s + f.valor, 0)
  const fmt = (v: number) => (metrica === 'valor' ? reais(v) : `${v} ${v === 1 ? 'oportunidade' : 'oportunidades'}`)
  // Recorte atual como filtro (mesma base de linhas + caminho percorrido).
  const ids = useMemo(() => new Set(linhas.map((l) => l.id)), [linhas])
  const noCaminho = (l: LinhaRelatorio) => ids.has(l.id) && filtros.every((f, i) => valorDim(l, caminho[i]) === f)
  const abrirLista = (f?: Fatia) => {
    if (!aoAbrirLista) return
    const trilha = [...filtros, ...(f ? [f.nome] : [])].join(' › ') || 'Tudo'
    aoAbrirLista(`${titulo}: ${trilha}`, (l) => noCaminho(l) && (!f || (f.outros ? f.outros.includes(valorDim(l, dim)) : valorDim(l, dim) === f.nome)))
  }
  // Clique: desce um nível; no último nível (ou em "Outros"), abre a lista.
  const descer = (f: Fatia) => { if (f.drill) setFiltros([...filtros, f.nome]); else abrirLista(f) }
  const clicavel = (f: Fatia) => f.drill || !!aoAbrirLista

  return (
    <div className="painel p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{titulo}</h3>
        <span className="flex items-center gap-2 text-xs text-suave">
          por {rotuloDim[dim].toLowerCase()}
          {aoAbrirLista && total > 0 && <button className="btn-fantasma -my-1 h-7 px-2 text-xs" onClick={() => abrirLista()}><List size={13} /> Ver lista</button>}
        </span>
      </div>
      <nav className="mb-2 flex flex-wrap items-center gap-1 text-xs" aria-label="Nível do detalhamento">
        <button className={`rounded px-1.5 py-0.5 ${nivel === 0 ? 'bg-elevada text-texto' : 'text-suave hover:bg-elevada'}`} onClick={() => setFiltros([])}>Tudo</button>
        {filtros.map((f, i) => (
          <span key={i} className="flex items-center gap-1">
            <ChevronRight size={12} className="text-fraco" />
            <button className={`rounded px-1.5 py-0.5 ${i === nivel - 1 ? 'bg-elevada text-texto' : 'text-suave hover:bg-elevada'}`} onClick={() => setFiltros(filtros.slice(0, i + 1))}>{f}</button>
          </span>
        ))}
      </nav>

      {total === 0 ? (
        <p className="py-16 text-center text-sm text-suave">Sem dados neste recorte.</p>
      ) : (
        <div className="grid items-center gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div className="relative mx-auto h-48 w-48 sm:h-44 sm:w-44">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={fatias} dataKey="valor" nameKey="nome" innerRadius="62%" outerRadius="95%"
                  paddingAngle={fatias.length > 1 ? 1.5 : 0} cornerRadius={4} stroke={SUPERFICIE} strokeWidth={2}
                  isAnimationActive={false}
                  onClick={(_: unknown, i: number) => descer(fatias[i])}>
                  {fatias.map((f) => <Cell key={f.nome} fill={f.cor} cursor={clicavel(f) ? 'pointer' : 'default'} />)}
                </Pie>
                <Tooltip content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const f = payload[0].payload as Fatia
                  return (
                    <div className="rounded-lg border border-borda bg-elevada px-3 py-2 text-xs shadow">
                      <div className="flex items-center gap-1.5 font-medium"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: f.cor }} />{f.nome}</div>
                      <div className="tabular-nums">{fmt(f.valor)} · {percentual(f.valor / total)}</div>
                      {clicavel(f) && <div className="text-suave">{f.drill ? 'Clique para detalhar' : 'Clique para ver a lista'}</div>}
                    </div>
                  )
                }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <button className={`rounded-full px-3 py-2 ${aoAbrirLista ? 'pointer-events-auto transition-colors hover:bg-elevada/70' : ''}`}
                onClick={() => abrirLista()} disabled={!aoAbrirLista} aria-label="Ver a lista deste total">
                <div className="text-lg font-semibold tabular-nums">{metrica === 'valor' ? reais(total) : total}</div>
                <div className="text-[11px] text-suave">{metrica === 'valor' ? 'fechado' : 'oportunidades'}</div>
              </button>
            </div>
          </div>
          <ul className="space-y-1 text-sm">
            {fatias.map((f) => (
              <li key={f.nome}>
                <button disabled={!clicavel(f)} onClick={() => descer(f)}
                  className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left ${clicavel(f) ? 'hover:bg-elevada' : 'cursor-default'}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: f.cor }} />
                  <span className="min-w-0 flex-1 truncate" title={f.nome}>{f.nome}</span>
                  <span className="tabular-nums text-suave">{metrica === 'valor' ? reais(f.valor) : f.valor}</span>
                  <span className="w-10 text-right tabular-nums text-xs text-suave">{percentual(f.valor / total)}</span>
                  {clicavel(f) && <ChevronRight size={14} className="text-fraco" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
