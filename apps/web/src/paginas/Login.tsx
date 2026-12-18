import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const entrar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) setErro('E-mail ou senha incorretos.')
    setEnviando(false)
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#0f172a] to-[#334155] p-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-6">
          <div className="text-2xl font-bold">⛏️ Garimpo</div>
          <p className="text-sm text-slate-500">O que vender, para quem e por quê.</p>
        </div>
        <label className="mb-1 block text-sm font-medium">E-mail</label>
        <input className="campo mb-3 w-full" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <label className="mb-1 block text-sm font-medium">Senha</label>
        <input className="campo mb-4 w-full" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" />
        {erro && <p className="mb-3 text-sm text-red-600">{erro}</p>}
        <button className="botao-primario w-full justify-center py-2" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
