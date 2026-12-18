import { Moon, Sun } from 'lucide-react'
import { useTema } from '../lib/tema'

/** Alterna claro ↔ escuro com um toque. "Sistema" continua disponível no menu do perfil. */
export default function BotaoTema() {
  const { efetivo, setTema } = useTema()
  const escuro = efetivo === 'escuro'
  return (
    <button className="btn-icone" onClick={() => setTema(escuro ? 'claro' : 'escuro')}
      aria-label={escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro'} title={escuro ? 'Tema claro' : 'Tema escuro'}>
      {escuro ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
