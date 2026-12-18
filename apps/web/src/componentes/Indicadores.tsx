import type { LinhaRelatorio } from '../lib/tipos'
import { reais } from '../lib/formato'

/** Topo do painel: abertas, urgentes, vendas e R$ vendido pelo Garimpo (mês e total). */
export default function Indicadores({ linhas }: { linhas: LinhaRelatorio[] }) {
  const inicioMes = new Date()
  inicioMes.setDate(1)
  inicioMes.setHours(0, 0, 0, 0)
  const abertas = linhas.filter((l) => l.status === 'nova' || l.status === 'contatado')
  const urgentes = abertas.filter((l) => l.urgencia === 'alta')
  const fechadas = linhas.filter((l) => l.status === 'fechou')
  const fechadasMes = fechadas.filter((l) => l.fechado_em && new Date(l.fechado_em) >= inicioMes)
  const soma = (ls: LinhaRelatorio[]) => ls.reduce((s, l) => s + (l.valor_fechado ?? 0), 0)

  const cards = [
    { rotulo: 'Oportunidades abertas', valor: String(abertas.length) },
    { rotulo: 'Urgentes', valor: String(urgentes.length), destaque: urgentes.length > 0 },
    { rotulo: 'Vendas fechadas', valor: String(fechadas.length), sub: `${fechadasMes.length} no mês` },
    { rotulo: 'Vendido pelo Garimpo', valor: reais(soma(fechadas)), sub: `${reais(soma(fechadasMes))} no mês` },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => (
        <div key={c.rotulo} className="cartao">
          <div className="text-xs font-medium text-slate-500">{c.rotulo}</div>
          <div className={`mt-1 text-2xl font-semibold tabular-nums ${c.destaque ? 'text-red-600' : ''}`}>{c.valor}</div>
          {c.sub && <div className="text-xs text-slate-500">{c.sub}</div>}
        </div>
      ))}
    </div>
  )
}
