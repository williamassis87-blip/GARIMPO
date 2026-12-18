import type { ReactNode } from 'react'

export default function Cabecalho({ titulo, descricao, acoes }: { titulo: ReactNode; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] md:text-2xl">{titulo}</h1>
        {descricao && <div className="mt-0.5 text-sm text-suave">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  )
}
