import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Copy, ExternalLink, X } from 'lucide-react'
import type { Evento, Oportunidade, Status } from '../lib/tipos'
import { estaAberta } from '../lib/tipos'
import { dataHora, porqueOrigem, reais, reaisCentavos, rotuloOrigem, rotuloStatus } from '../lib/formato'
import { historico, lerValor, mudarStatus } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import { iconeOrigem, Prioridade, StatusTexto } from './Indicadores'

const MOTIVOS_PERDA = ['Sem interesse', 'Preço', 'Já usa outra solução', 'Sem retorno do cliente', 'Momento inadequado', 'Outro']

const PROXIMO: Partial<Record<Status, { status: Status; rotulo: string }>> = {
  nova: { status: 'contatado', rotulo: 'Marcar em contato' },
  contatado: { status: 'negociacao', rotulo: 'Mover para negociação' },
}

/** Painel lateral (desktop) / tela cheia (celular) com o porquê, o valor, as ações e o histórico. */
export default function PainelOportunidade({ oportunidade: o, aoFechar, aoMudar }: {
  oportunidade: Oportunidade; aoFechar: () => void; aoMudar: () => void
}) {
  const { sessao } = useSessao()
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [modo, setModo] = useState<'nada' | 'fechar' | 'perder'>('nada')
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  const [detalhe, setDetalhe] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => { historico(o.id).then(setEventos) }, [o.id, o.status])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aoFechar])
  useEffect(() => { setModo('nada'); setErro(null) }, [o.id])

  const executar = async (status: Status, opcoes: { valor?: number; motivo?: string } = {}) => {
    setOcupado(true); setErro(null)
    try {
      await mudarStatus(o.id, status, opcoes)
      setModo('nada')
      aoMudar()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const confirmarFechamento = (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(valor)
    if (!v) return setErro('Informe o valor fechado (ex.: 1.890,00).')
    executar('fechou', { valor: v })
  }
  const confirmarPerda = (e: FormEvent) => {
    e.preventDefault()
    if (!motivo) return setErro('Escolha o motivo da perda.')
    executar('perdida', { motivo: detalhe.trim() ? `${motivo} — ${detalhe.trim()}` : motivo })
  }
  const copiar = async () => {
    await navigator.clipboard.writeText(`${o.cliente} — ${o.produto}\n${o.mensagem_vendedor}\nPor quê: ${o.motivo}\nEvidência: ${o.evidencia}`)
    setCopiado(true); setTimeout(() => setCopiado(false), 1500)
  }

  const Icone = iconeOrigem[o.origem]
  const proximo = PROXIMO[o.status]
  const aberta = estaAberta(o.status)

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={`Oportunidade: ${o.cliente}`}>
      <div className="absolute inset-0 animate-aparecer bg-black/50 backdrop-blur-[1px]" onClick={aoFechar} />
      <aside className="absolute inset-0 flex animate-entrarBaixo flex-col bg-fundo2 md:inset-y-0 md:left-auto md:right-0 md:w-[480px] md:animate-entrarDireita md:border-l md:border-borda md:shadow-painel">
        <header className="flex items-start gap-3 border-b border-divisor px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              <StatusTexto status={o.status} />
              <Prioridade urgencia={o.urgencia} />
            </div>
            <h2 className="mt-2 truncate text-lg font-semibold tracking-[-0.01em]">{o.cliente}</h2>
            <div className="text-sm text-suave">Recomendação: <span className="font-medium text-texto">{o.produto}</span></div>
          </div>
          <button className="btn-icone -mr-2" onClick={aoFechar} aria-label="Fechar painel"><X size={18} /></button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section>
            <div className="rotulo mb-2">Por que estamos indicando</div>
            <div className="flex gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-elevada text-suave"><Icone size={15} /></span>
              <div className="min-w-0">
                <div className="text-sm font-medium">{porqueOrigem[o.origem]}</div>
                <p className="mt-1 text-sm text-suave">{o.motivo}</p>
              </div>
            </div>
            <figure className="mt-3 rounded-md border-l-2 border-oportunidade/70 bg-oportunidade/[0.06] px-3 py-2.5">
              <blockquote className="text-sm">{o.evidencia}</blockquote>
              <figcaption className="mt-1 text-2xs text-fraco">Evidência · {rotuloOrigem[o.origem]}</figcaption>
            </figure>
          </section>

          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-divisor bg-divisor">
            <div className="bg-fundo2 px-3 py-2.5">
              <div className="text-2xs text-fraco">{o.status === 'fechou' ? 'Valor fechado' : 'Preço de tabela'}</div>
              <div className="num mt-0.5 text-[15px] font-semibold">
                {o.status === 'fechou' ? reaisCentavos(o.valor_fechado) : o.preco_mensal ? <>{reais(o.preco_mensal)}<span className="text-sm font-normal text-fraco">/mês</span></> : '—'}
              </div>
            </div>
            <div className="bg-fundo2 px-3 py-2.5">
              <div className="text-2xs text-fraco">Implantação</div>
              <div className="num mt-0.5 text-[15px] font-semibold">{o.preco_implantacao ? reais(o.preco_implantacao) : '—'}</div>
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <span className="rotulo">Mensagem sugerida</span>
              <button className="btn-fantasma -mr-2 h-7 px-2 text-xs" onClick={copiar}>
                {copiado ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
              </button>
            </div>
            <p className="text-sm text-suave">{o.mensagem_vendedor}</p>
          </section>

          {o.status === 'perdida' && o.motivo_perda && (
            <section>
              <div className="rotulo mb-1">Motivo da perda</div>
              <p className="text-sm">{o.motivo_perda}</p>
            </section>
          )}

          <section>
            <div className="rotulo mb-3">Histórico</div>
            <ol className="relative ml-1 space-y-3 border-l border-divisor pl-4">
              {eventos === null && <li className="h-4 w-40 animate-pulse rounded bg-elevada" aria-label="Carregando histórico" />}
              {eventos?.length === 0 && <li className="text-sm text-fraco">Sem movimentações registradas.</li>}
              {eventos?.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border-2 border-fundo2 bg-borda" />
                  <div className="text-sm">{e.status_de ? <>Movida para <span className="font-medium">{rotuloStatus[e.status_para]}</span></> : 'Oportunidade identificada'}</div>
                  <div className="text-2xs text-fraco">{dataHora(e.criado_em)}{e.user_id ? (e.user_id === sessao?.user.id ? ' · por você' : ' · pela equipe') : ''}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <footer className="border-t border-divisor px-5 [&_button]:h-11 md:[&_button]:h-8 [&_a]:h-11 md:[&_a]:h-8 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {erro && <p className="mb-2 text-sm text-atencao">{erro}</p>}
          {modo === 'fechar' && (
            <form onSubmit={confirmarFechamento} className="mb-3 space-y-2">
              <label className="block text-sm">
                <span className="text-suave">Valor fechado de <span className="text-texto">{o.produto}</span></span>
                <input className="campo mt-1" inputMode="decimal" autoFocus placeholder="R$ 0,00" value={valor} onChange={(e) => setValor(e.target.value)} />
              </label>
              {o.preco_mensal && <p className="text-2xs text-fraco">Tabela: {reais(o.preco_mensal)}/mês{o.preco_implantacao ? ` + ${reais(o.preco_implantacao)} de implantação` : ''}.</p>}
              <div className="flex gap-2">
                <button className="btn-sucesso flex-1" disabled={ocupado}>Confirmar venda</button>
                <button type="button" className="btn-secundario" onClick={() => setModo('nada')}>Cancelar</button>
              </div>
            </form>
          )}
          {modo === 'perder' && (
            <form onSubmit={confirmarPerda} className="mb-3 space-y-2">
              <div className="text-sm text-suave">Motivo da perda</div>
              <div className="flex flex-wrap gap-1.5">
                {MOTIVOS_PERDA.map((m) => (
                  <button type="button" key={m} onClick={() => setMotivo(m)} aria-pressed={motivo === m}
                    className={`h-8 rounded-md border px-2.5 text-sm transition-colors ${motivo === m ? 'border-texto/40 bg-elevada text-texto' : 'border-borda text-suave hover:text-texto'}`}>{m}</button>
                ))}
              </div>
              <input className="campo" placeholder="Detalhe (opcional)" value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
              <div className="flex gap-2">
                <button className="btn-primario flex-1" disabled={ocupado}>Registrar perda</button>
                <button type="button" className="btn-secundario" onClick={() => setModo('nada')}>Cancelar</button>
              </div>
            </form>
          )}
          {modo === 'nada' && (
            <div className="flex flex-wrap items-center gap-2">
              {aberta && proximo && (
                <button className="btn-primario flex-1 sm:flex-none" disabled={ocupado} onClick={() => executar(proximo.status)}>
                  {proximo.rotulo} <ArrowRight size={14} />
                </button>
              )}
              {aberta && <button className={`${o.status === 'negociacao' ? 'btn-sucesso flex-1 sm:flex-none' : 'btn-secundario'}`} onClick={() => { setModo('fechar'); setErro(null) }}>Fechar venda</button>}
              {aberta && <button className="btn-fantasma" onClick={() => { setModo('perder'); setErro(null) }}>Perdida</button>}
              <Link to={`/carteira/${o.cliente_id}`} className="btn-fantasma ml-auto" onClick={aoFechar}>Abrir cliente <ExternalLink size={13} /></Link>
            </div>
          )}
        </footer>
      </aside>
    </div>
  )
}
