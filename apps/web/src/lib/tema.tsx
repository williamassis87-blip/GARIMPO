import { useSyncExternalStore } from 'react'

export type Tema = 'sistema' | 'claro' | 'escuro'
const CHAVE = 'garimpo-tema'

// Estado único do tema para a página inteira: todos os botões e menus ficam sincronizados.
let atual: Tema = (typeof localStorage !== 'undefined' && (localStorage.getItem(CHAVE) as Tema)) || 'escuro'
const ouvintes = new Set<() => void>()
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null

export const temaEfetivo = (t: Tema = atual): 'claro' | 'escuro' => (t === 'sistema' ? (mq?.matches ? 'escuro' : 'claro') : t)

function aplicar() {
  document.documentElement.classList.toggle('dark', temaEfetivo() === 'escuro')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', temaEfetivo() === 'escuro' ? '#080D18' : '#F6F7F9')
}
mq?.addEventListener('change', () => { if (atual === 'sistema') { aplicar(); ouvintes.forEach((f) => f()) } })

export function definirTema(t: Tema) {
  atual = t
  localStorage.setItem(CHAVE, t)
  aplicar()
  ouvintes.forEach((f) => f())
}

export function useTema() {
  const tema = useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => atual)
  return { tema, efetivo: temaEfetivo(tema), setTema: definirTema }
}
