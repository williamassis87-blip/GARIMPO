import type { ReactNode } from 'react'

export interface Indicador { rotulo: string; valor: ReactNode; detalhe?: ReactNode; tom?: 'oportunidade' | 'sucesso' | 'atencao' }

/** Indicadores numa faixa compacta, separados por divisórias — sem cartões gigantes. */
export default function FaixaIndicadores({ itens }: { itens: Indicador[] }) {
  const tom = { oportunidade: 'text-oportunidade', sucesso: 'text-sucesso', atencao: 'text-atencao' }
  return (
    <div className="painel grid grid-cols-2 overflow-hidden md:flex md:divide-x md:divide-divisor">
      {itens.map((i, n) => (
        <div key={i.rotulo} className={`min-w-0 flex-1 px-4 py-3.5 ${n % 2 === 1 ? 'border-l border-divisor md:border-l-0' : ''} ${n >= 2 ? 'border-t border-divisor md:border-t-0' : ''}`}>
          <div className="truncate text-xs text-suave">{i.rotulo}</div>
          <div className={`num mt-1 text-xl font-semibold tracking-[-0.02em] ${i.tom ? tom[i.tom] : ''}`}>{i.valor}</div>
          {i.detalhe && <div className="num mt-0.5 truncate text-2xs text-fraco">{i.detalhe}</div>}
        </div>
      ))}
    </div>
  )
}
