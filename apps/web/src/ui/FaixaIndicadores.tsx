import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export interface Indicador {
  rotulo: string; valor: ReactNode; detalhe?: ReactNode; tom?: 'oportunidade' | 'sucesso' | 'atencao'
  /** Drill: abre um detalhe (função) ou navega (link). */
  aoClicar?: () => void
  para?: string
}

/** Indicadores numa faixa compacta. Clicáveis quando têm drill: mostram seta ao passar o mouse. */
export default function FaixaIndicadores({ itens }: { itens: Indicador[] }) {
  const tom = { oportunidade: 'text-oportunidade', sucesso: 'text-sucesso', atencao: 'text-atencao' }
  return (
    <div className="painel grid grid-cols-2 overflow-hidden md:flex md:divide-x md:divide-divisor">
      {itens.map((i, n) => {
        const classe = `group relative block min-w-0 flex-1 px-4 py-3.5 text-left ${n % 2 === 1 ? 'border-l border-divisor md:border-l-0' : ''} ${n >= 2 ? 'border-t border-divisor md:border-t-0' : ''} ${i.aoClicar || i.para ? 'transition-colors hover:bg-elevada/60 focus-visible:bg-elevada/60' : ''}`
        const conteudo = (
          <>
            <div className="flex items-center justify-between gap-1 truncate text-xs text-suave">
              {i.rotulo}
              {(i.aoClicar || i.para) && <ChevronRight size={13} className="shrink-0 text-fraco opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />}
            </div>
            <div className={`num mt-1 text-xl font-semibold tracking-[-0.02em] ${i.tom ? tom[i.tom] : ''}`}>{i.valor}</div>
            {i.detalhe && <div className="num mt-0.5 truncate text-2xs text-fraco">{i.detalhe}</div>}
          </>
        )
        if (i.para) return <Link key={i.rotulo} to={i.para} className={classe} aria-label={`${i.rotulo}: ver detalhes`}>{conteudo}</Link>
        if (i.aoClicar) return <button key={i.rotulo} onClick={i.aoClicar} className={classe} aria-label={`${i.rotulo}: ver detalhes`}>{conteudo}</button>
        return <div key={i.rotulo} className={classe}>{conteudo}</div>
      })}
    </div>
  )
}
