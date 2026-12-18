import { percentual } from '../../lib/formato'

export interface Barra { nome: string; valor: number; detalhe?: string; cor: string }

/** Barras horizontais simples (HTML), com rótulo direto e valor por extenso. */
export default function Barras({ barras, maximo, formatar = percentual }: {
  barras: Barra[]; maximo?: number; formatar?: (v: number) => string
}) {
  const max = maximo ?? Math.max(...barras.map((b) => b.valor), 0)
  return (
    <ul className="space-y-2.5">
      {barras.map((b) => (
        <li key={b.nome} className="text-sm">
          <div className="mb-1 flex justify-between gap-2">
            <span>{b.nome}</span>
            <span className="tabular-nums text-slate-600">{formatar(b.valor)}{b.detalhe && <span className="ml-1 text-xs text-slate-400">{b.detalhe}</span>}</span>
          </div>
          <div className="h-2.5 rounded bg-slate-100" title={`${b.nome}: ${formatar(b.valor)}`}>
            <div className="h-2.5 rounded" style={{ width: `${max > 0 ? Math.max(2, (b.valor / max) * 100) : 0}%`, background: b.cor }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
