import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Perfil } from './tipos'

interface Sessao {
  carregando: boolean
  sessao: Session | null
  perfil: Perfil | null
  revendaNome: string | null
  sair: () => Promise<void>
}

const Ctx = createContext<Sessao | null>(null)

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [revendaNome, setRevendaNome] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (sessao === null) {
      setPerfil(null)
      setCarregando(false)
      return
    }
    setCarregando(true)
    ;(async () => {
      const { data: p } = await supabase
        .from('usuarios_revenda')
        .select('user_id, revenda_id, papel, nome, email')
        .eq('user_id', sessao.user.id)
        .maybeSingle()
      setPerfil(p as Perfil | null)
      if (p) {
        const { data: r } = await supabase.from('revendas').select('nome').eq('id', p.revenda_id).maybeSingle()
        setRevendaNome(r?.nome ?? null)
      }
      setCarregando(false)
    })()
  }, [sessao])

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return <Ctx.Provider value={{ carregando, sessao, perfil, revendaNome, sair }}>{children}</Ctx.Provider>
}

export function useSessao() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSessao fora do ProvedorSessao')
  return c
}
