import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

export default function MinhaConta() {
  const { perfil, sessao } = useSessao()
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const forte = senha.length >= 10 && /[a-zA-Z]/.test(senha) && /\d/.test(senha)

  const trocar = async (e: FormEvent) => {
    e.preventDefault()
    if (!forte) return setMsg({ ok: false, texto: 'Use pelo menos 10 caracteres, com letras e números.' })
    if (senha !== confirma) return setMsg({ ok: false, texto: 'As senhas não conferem.' })
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setMsg({ ok: false, texto: /different|same/i.test(error.message) ? 'A nova senha precisa ser diferente da atual.' : error.message })
    setSenha(''); setConfirma('')
    setMsg({ ok: true, texto: 'Senha alterada.' })
  }

  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] md:text-2xl">Minha conta</h1>
      <div className="painel p-4 text-sm">
        <div className="font-medium">{perfil?.nome}</div>
        <div className="text-suave">{sessao?.user.email}</div>
      </div>
      <form onSubmit={trocar} className="painel p-4 space-y-3">
        <h2 className="font-semibold">Trocar senha</h2>
        <input className="campo w-full" type="password" placeholder="Nova senha" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <input className="campo w-full" type="password" placeholder="Repita a nova senha" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
        <p className="text-xs text-suave">Mínimo de 10 caracteres, com letras e números. Não reaproveite a senha de outros serviços.</p>
        {msg && <p className={`text-sm ${msg.ok ? 'text-sucesso' : 'text-atencao'}`}>{msg.texto}</p>}
        <button className="btn-primario" disabled={enviando || !senha}>{enviando ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </div>
  )
}
