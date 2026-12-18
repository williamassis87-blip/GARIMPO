import { ChevronRight } from 'lucide-react'
import { percentual } from '../../lib/formato'

export interface Barra { nome: string; valor: number; detalhe?: string; cor: string; aoClicar?: () => void }

/** Barras horizontais com rótulo direto. Com `aoClicar`, cada barra abre o detalhe (drill). */
export default function Barras({ barras, maximo, formatar = percentual }: {
  barras: Barra[]; maximo?: number; formatar?: (v: number) => string
}) {
  const max = maximo ?? Math.max(...barras.map((b) => b.valor), 0)
  return (
    <ul className="-mx-2 space-y-0.5">
      {barras.map((b) => {
        const corpo = (
          <>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="truncate">{b.nome}</span>
              <span className="num flex shrink-0 items-center gap-1 text-suave">
                {formatar(b.valor)}{b.detalhe && <span className="text-xs text-fraco">{b.detalhe}</span>}
                {b.aoClicar && <ChevronRight size={13} className="text-fraco opacity-0 transition group-hover:opacity-100" />}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-elevada" title={`${b.nome}: ${formatar(b.valor)}`}>
              <div className="h-1.5 rounded-full" style={{ width: `${max > 0 ? Math.max(2, (b.valor / max) * 100) : 0}%`, background: b.cor }} />
            </div>
          </>
        )
        return (
          <li key={b.nome} className="text-sm">
            {b.aoClicar
              ? <button onClick={b.aoClicar} className="group block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-elevada/60" aria-label={`${b.nome}: ver detalhes`}>{corpo}</button>
              : <div className="px-2 py-1.5">{corpo}</div>}
          </li>
        )
      })}
    </ul>
  )
}
