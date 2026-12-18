import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, X } from 'lucide-react'
import type { Oportunidade } from '../lib/tipos'
import { estaAberta } from '../lib/tipos'
import { reais } from '../lib/formato'
import ListaOportunidades from './ListaOportunidades'
import PainelOportunidade from './PainelOportunidade'
import Vazio from './Vazio'

/** O que está por trás de um número ou de um pedaço de gráfico. */
export interface Drill {
  titulo: string
  subtitulo?: string
  filtro: (o: Oportunidade) => boolean
  /** Link para a tela Oportunidades já filtrada (opcional). */
  link?: string
}

/**
 * Painel lateral com a lista das oportunidades de um número/gráfico.
 * Recalcula a partir de `linhas`, então reflete na hora qualquer ação feita no detalhe.
 */
export default function DrillLista({ drill, linhas, aoFechar, aoMudar }: {
  drill: Drill; linhas: Oportunidade[]; aoFechar: () => void; aoMudar: () => void
}) {
  const [abertaId, setAbertaId] = useState<string | null>(null)
  const itens = useMemo(() => linhas.filter(drill.filtro), [linhas, drill])
  const aberta = linhas.find((o) => o.id === abertaId)
  const potencial = itens.filter((o) => estaAberta(o.status)).reduce((s, o) => s + (o.preco_mensal ?? 0), 0)
  const fechado = itens.reduce((s, o) => s + (o.status === 'fechou' ? o.valor_fechado ?? 0 : 0), 0)

  useEffect(() => {
    if (abertaId) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aoFechar, abertaId])

  return (
    <div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label={drill.titulo}>
      <div className="absolute inset-0 animate-aparecer bg-black/50" onClick={aoFechar} />
      <aside className="absolute inset-0 flex animate-entrarBaixo flex-col bg-fundo2 md:inset-y-0 md:left-auto md:right-0 md:w-[560px] md:animate-entrarDireita md:border-l md:border-borda md:shadow-painel">
        <header className="flex items-start gap-3 border-b border-divisor px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <div className="rotulo">Detalhe</div>
            <h2 className="mt-1 text-lg font-semibold tracking-[-0.01em]">{drill.titulo}</h2>
            {drill.subtitulo && <p className="text-sm text-suave">{drill.subtitulo}</p>}
            <p className="num mt-2 text-xs text-suave">
              {itens.length} oportunidade(s)
              {potencial > 0 && <> · potencial <span className="text-oportunidade">{reais(potencial)}/mês</span></>}
              {fechado > 0 && <> · fechado <span className="text-sucesso">{reais(fechado)}</span></>}
            </p>
          </div>
          <button className="btn-icone -mr-2" onClick={aoFechar} aria-label="Fechar detalhe"><X size={18} /></button>
        </header>
        <div className="flex-1 overflow-y-auto">
          {itens.length === 0 ? <Vazio titulo="Nada neste recorte" /> : <ListaOportunidades compacta itens={itens} aoAbrir={(o) => setAbertaId(o.id)} />}
        </div>
        {drill.link && (
          <footer className="border-t border-divisor px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <Link to={drill.link} className="btn-secundario w-full" onClick={aoFechar}>{drill.link.startsWith('/carteira') ? 'Abrir ficha do cliente' : 'Abrir em Oportunidades'} <ArrowUpRight size={14} /></Link>
          </footer>
        )}
      </aside>
      {aberta && <PainelOportunidade oportunidade={aberta} aoFechar={() => setAbertaId(null)} aoMudar={aoMudar} />}
    </div>
  )
}
