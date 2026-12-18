import { ChevronRight } from 'lucide-react'
import type { Oportunidade } from '../lib/tipos'
import { reais, relativo } from '../lib/formato'
import { Porque, Prioridade, StatusTexto } from './Indicadores'

/** Lista comercial: uma linha por oportunidade, leitura rápida. Clique abre o painel de detalhes. */
export default function ListaOportunidades({ itens, aoAbrir, semCliente = false, compacta = false }: {
  itens: Oportunidade[]; aoAbrir: (o: Oportunidade) => void; semCliente?: boolean
  /** Para painéis estreitos: layout de uma coluna, sem colunas laterais. */
  compacta?: boolean
}) {
  // Em painéis, o layout não pode depender do tamanho da tela inteira.
  const so = (classe: string) => (compacta ? 'hidden' : classe)
  const sempre = (classe: string) => (compacta ? '' : classe)
  return (
    <ul className="divide-y divide-divisor">
      {itens.map((o) => (
        <li key={o.id}>
          <button className="linha group" onClick={() => aoAbrir(o)}>
            <div className={`${so('hidden md:block')} w-16 shrink-0`}><Prioridade urgencia={o.urgencia} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate font-medium">{semCliente ? o.produto : o.cliente}</span>
                {!semCliente && <span className={`${so('hidden sm:inline')} shrink-0 text-sm text-suave`}>· {o.produto}</span>}
              </div>
              {!semCliente && <div className={`truncate text-sm text-suave ${sempre('sm:hidden')}`}>{o.produto}</div>}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={sempre('md:hidden')}><Prioridade urgencia={o.urgencia} /></span>
                <span className={sempre('sm:hidden')}><StatusTexto status={o.status} /></span>
                <Porque origem={o.origem} />
                <span className="text-xs text-fraco">{relativo(o.criado_em)}</span>
              </div>
            </div>
            <div className={`${compacta ? 'block' : 'hidden lg:block'} w-24 shrink-0 text-right`}>
              {o.status === 'fechou' && o.valor_fechado
                ? <span className="num text-sm text-sucesso">{reais(o.valor_fechado)}</span>
                : o.preco_mensal
                  ? <span className="num text-sm">{reais(o.preco_mensal)}<span className="text-fraco">/mês</span></span>
                  : <span className="text-sm text-fraco">—</span>}
            </div>
            <div className={`${so('hidden sm:block')} w-32 shrink-0`}><StatusTexto status={o.status} /></div>
            <ChevronRight size={16} className="shrink-0 text-fraco transition-transform group-hover:translate-x-0.5" />
          </button>
        </li>
      ))}
    </ul>
  )
}
