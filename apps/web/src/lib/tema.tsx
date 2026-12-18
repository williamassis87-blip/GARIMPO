import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

export type Tema = 'sistema' | 'claro' | 'escuro'
const CHAVE = 'garimpo-tema'

function aplicar(tema: Tema) {
  const escuro = tema === 'escuro' || (tema === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', escuro)
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => (localStorage.getItem(CHAVE) as Tema) || 'sistema')
  useEffect(() => {
    localStorage.setItem(CHAVE, tema)
    aplicar(tema)
    if (tema !== 'sistema') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const ouvir = () => aplicar('sistema')
    mq.addEventListener('change', ouvir)
    return () => mq.removeEventListener('change', ouvir)
  }, [tema])
  return { tema, setTema }
}

const OPCOES: { valor: Tema; rotulo: string; icone: typeof Sun }[] = [
  { valor: 'claro', rotulo: 'Claro', icone: Sun },
  { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
  { valor: 'sistema', rotulo: 'Sistema', icone: Monitor },
]

export function SeletorTema({ compacto = false }: { compacto?: boolean }) {
  const { tema, setTema } = useTema()
  if (compacto) {
    const i = OPCOES.findIndex((o) => o.valor === tema)
    const atual = OPCOES[i]
    const proximo = OPCOES[(i + 1) % OPCOES.length]
    const Icone = atual.icone
    return (
      <button onClick={() => setTema(proximo.valor)} className="text-slate-500" aria-label={`Tema: ${atual.rotulo}. Trocar para ${proximo.rotulo}`} title={`Tema: ${atual.rotulo}`}>
        <Icone size={18} />
      </button>
    )
  }
  return (
    <div className="flex rounded-lg border border-slate-200 p-0.5" role="radiogroup" aria-label="Tema">
      {OPCOES.map(({ valor, rotulo, icone: Icone }) => (
        <button key={valor} role="radio" aria-checked={tema === valor} title={rotulo} onClick={() => setTema(valor)}
          className={`flex flex-1 items-center justify-center rounded-md py-1 ${tema === valor ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
          <Icone size={14} />
        </button>
      ))}
    </div>
  )
}
