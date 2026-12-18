import type { Origem, Status, Urgencia } from '../lib/tipos'
import { corStatus, corUrgencia, rotuloStatus, rotuloUrgencia, porqueOrigem } from '../lib/formato'
import { Globe, Headset, MessageSquare, PackageOpen } from 'lucide-react'

export function StatusTexto({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${corStatus[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      <span className={status === 'perdida' ? '' : 'text-suave'}>{rotuloStatus[status]}</span>
    </span>
  )
}

/** Prioridade como três barras (forma + cor + texto: nunca só cor). */
export function Prioridade({ urgencia, comTexto = true }: { urgencia: Urgencia; comTexto?: boolean }) {
  const nivel = urgencia === 'alta' ? 3 : urgencia === 'media' ? 2 : 1
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${corUrgencia[urgencia]}`} title={`Prioridade ${rotuloUrgencia[urgencia].toLowerCase()}`}>
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`w-[3px] rounded-sm ${i <= nivel ? 'bg-current' : 'bg-borda'}`} style={{ height: 4 + i * 3 }} />
        ))}
      </span>
      {comTexto && <span className="text-suave">{rotuloUrgencia[urgencia]}</span>}
    </span>
  )
}

export const iconeOrigem: Record<Origem, typeof Globe> = {
  base: PackageOpen, publico: Globe, suporte: Headset, comercial: MessageSquare,
}

export function Porque({ origem }: { origem: Origem }) {
  const Icone = iconeOrigem[origem]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-suave">
      <Icone size={13} className="text-fraco" /> {porqueOrigem[origem]}
    </span>
  )
}
