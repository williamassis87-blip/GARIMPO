import type { ReactNode } from 'react'

export default function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="text-sm font-medium">{titulo}</div>
      {texto && <p className="mt-1 max-w-sm text-sm text-suave">{texto}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  )
}

export function Carregando({ linhas = 6 }: { linhas?: number }) {
  return (
    <div className="divide-y divide-divisor" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <div className="h-3 w-1/3 animate-pulse rounded bg-elevada" />
          <div className="ml-auto h-3 w-16 animate-pulse rounded bg-elevada" />
        </div>
      ))}
    </div>
  )
}
