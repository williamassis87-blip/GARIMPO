import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Marca } from '../ui/Logo'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const entrar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true); setErro(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) setErro('E-mail ou senha incorretos.')
    setEnviando(false)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-[360px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <Marca tamanho={36} />
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">Entrar no Garimpo</h1>
          <p className="mt-1 text-sm text-suave">Inteligência comercial para a sua carteira.</p>
        </div>
        <form onSubmit={entrar} className="space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-sm text-suave">E-mail</span>
            <input className="campo" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm text-suave">Senha</span>
            <input className="campo" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" />
          </label>
          {erro && <p className="text-sm text-atencao" role="alert">{erro}</p>}
          <button className="btn-primario h-10 w-full" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </div>
    </div>
  )
}
