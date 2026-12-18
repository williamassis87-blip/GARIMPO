import { ChevronRight } from 'lucide-react'
import type { Oportunidade } from '../lib/tipos'
import { reais, relativo } from '../lib/formato'
import { Porque, Prioridade, StatusTexto } from './Indicadores'

/** Lista comercial: uma linha por oportunidade, leitura rápida. Clique abre o painel de detalhes. */
export default function ListaOportunidades({ itens, aoAbrir, semCliente = false }: {
  itens: Oportunidade[]; aoAbrir: (o: Oportunidade) => void; semCliente?: boolean
}) {
  return (
    <ul className="divide-y divide-divisor">
      {itens.map((o) => (
        <li key={o.id}>
          <button className="linha group" onClick={() => aoAbrir(o)}>
            <div className="hidden w-16 shrink-0 md:block"><Prioridade urgencia={o.urgencia} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate font-medium">{semCliente ? o.produto : o.cliente}</span>
                {!semCliente && <span className="hidden shrink-0 text-sm text-suave sm:inline">· {o.produto}</span>}
              </div>
              {!semCliente && <div className="truncate text-sm text-suave sm:hidden">{o.produto}</div>}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="md:hidden"><Prioridade urgencia={o.urgencia} /></span>
                <span className="sm:hidden"><StatusTexto status={o.status} /></span>
                <Porque origem={o.origem} />
                <span className="text-xs text-fraco">{relativo(o.criado_em)}</span>
              </div>
            </div>
            <div className="hidden w-28 shrink-0 text-right lg:block">
              {o.status === 'fechou' && o.valor_fechado
                ? <span className="num text-sm text-sucesso">{reais(o.valor_fechado)}</span>
                : o.preco_mensal
                  ? <span className="num text-sm">{reais(o.preco_mensal)}<span className="text-fraco">/mês</span></span>
                  : <span className="text-sm text-fraco">—</span>}
            </div>
            <div className="hidden w-32 shrink-0 sm:block"><StatusTexto status={o.status} /></div>
            <ChevronRight size={16} className="shrink-0 text-fraco transition-transform group-hover:translate-x-0.5" />
          </button>
        </li>
      ))}
    </ul>
  )
}
