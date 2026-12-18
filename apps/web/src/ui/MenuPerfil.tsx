import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Monitor, Moon, Sun, User } from 'lucide-react'
import { useSessao } from '../lib/sessao'
import { useTema, type Tema } from '../lib/tema'
import { iniciais } from '../lib/formato'

export function Avatar({ nome, tamanho = 28 }: { nome: string | null | undefined; tamanho?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-elevada text-2xs font-semibold text-suave ring-1 ring-borda"
      style={{ width: tamanho, height: tamanho }}>{iniciais(nome)}</span>
  )
}

const TEMAS: { valor: Tema; rotulo: string; icone: typeof Sun }[] = [
  { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
  { valor: 'claro', rotulo: 'Claro', icone: Sun },
  { valor: 'sistema', rotulo: 'Sistema', icone: Monitor },
]

/** Menu do usuário: conta, tema e sair. `compacto` mostra só o avatar (barra do celular). */
export default function MenuPerfil({ compacto = false }: { compacto?: boolean }) {
  const { perfil, sessao, sair } = useSessao()
  const { tema, setTema } = useTema()
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const nome = perfil?.nome ?? sessao?.user.email

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setAberto(!aberto)} aria-haspopup="menu" aria-expanded={aberto}
        className={compacto ? 'flex h-10 w-10 items-center justify-center rounded-full' : 'flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left hover:bg-elevada'}>
        <Avatar nome={nome} />
        {!compacto && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{nome}</span>
            <span className="block text-2xs text-fraco">{perfil?.papel === 'admin' ? 'Administrador' : 'Vendedor'}</span>
          </span>
        )}
      </button>
      {aberto && (
        <div role="menu" className={`absolute z-50 w-60 animate-aparecer rounded-lg border border-borda bg-elevada p-1 shadow-menu ${compacto ? 'right-0 top-11' : 'bottom-12 left-0'}`}>
          <div className="px-2.5 py-2">
            <div className="truncate text-sm font-medium">{nome}</div>
            <div className="truncate text-2xs text-fraco">{sessao?.user.email}</div>
          </div>
          <div className="my-1 h-px bg-divisor" />
          <Link role="menuitem" to="/conta" onClick={() => setAberto(false)} className="flex h-9 items-center gap-2 rounded-md px-2.5 text-sm text-suave hover:bg-superficie hover:text-texto">
            <User size={15} /> Minha conta
          </Link>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-sm text-suave">Tema</span>
            <div className="segmentado">
              {TEMAS.map(({ valor, rotulo, icone: Icone }) => (
                <button key={valor} aria-pressed={tema === valor} title={rotulo} aria-label={`Tema ${rotulo}`} onClick={() => setTema(valor)}><Icone size={13} /></button>
              ))}
            </div>
          </div>
          <div className="my-1 h-px bg-divisor" />
          <button role="menuitem" onClick={sair} className="flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-sm text-suave hover:bg-superficie hover:text-texto">
            <LogOut size={15} /> Sair
          </button>
        </div>
      )}
    </div>
  )
}
