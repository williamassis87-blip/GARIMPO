import { useEffect, useState } from 'react'

export type Tema = 'sistema' | 'claro' | 'escuro'
const CHAVE = 'garimpo-tema'

function aplicar(tema: Tema) {
  const escuro = tema === 'escuro' || (tema === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', escuro)
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => (localStorage.getItem(CHAVE) as Tema) || 'escuro')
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
