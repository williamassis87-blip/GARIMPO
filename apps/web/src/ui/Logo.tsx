/** Marca do Garimpo: pepita lapidada + nome. Sem emoji. */
export function Marca({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 4l10 9-10 15L6 13z" className="fill-marca" />
      <path d="M6 13h20L16 28z" className="fill-marca" opacity=".55" />
      <path d="M11 13l5-9 5 9z" className="fill-marca" opacity=".35" style={{ mixBlendMode: 'screen' }} />
    </svg>
  )
}

export default function Logo({ subtitulo }: { subtitulo?: string | null }) {
  return (
    <div className="flex items-center gap-2.5">
      <Marca />
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-[-0.01em]">Garimpo</div>
        {subtitulo && <div className="max-w-[150px] truncate text-2xs text-fraco">{subtitulo}</div>}
      </div>
    </div>
  )
}
