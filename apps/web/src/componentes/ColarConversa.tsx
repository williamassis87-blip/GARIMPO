import { useState } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerConversa } from '../lib/conversa'

/** Admin cola uma conversa de suporte; ela entra no próximo diagnóstico como fonte "suporte". */
export default function ColarConversa({ clienteId, revendaId, aoSalvar }: { clienteId: string; revendaId: string; aoSalvar: () => void }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const mensagens = lerConversa(texto)

  const salvar = async () => {
    const { error } = await supabase.from('conversas').insert({
      revenda_id: revendaId, cliente_id: clienteId, origem: 'manual',
      id_externo: `MANUAL-${Date.now()}`, encerrado_em: new Date().toISOString(), mensagens,
    })
    if (error) { setMsg(error.message); return }
    setMsg('Conversa salva. Ela entra no próximo diagnóstico.')
    setTexto(''); setAberto(false); aoSalvar()
  }

  if (!aberto) {
    return (
      <div>
        <button className="botao-secundario" onClick={() => { setAberto(true); setMsg(null) }}><MessageSquarePlus size={14} /> Colar conversa de suporte</button>
        {msg && <p className="mt-2 text-xs text-green-700">{msg}</p>}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <textarea className="campo h-36 w-full font-mono text-xs" value={texto} onChange={(e) => setTexto(e.target.value)}
        placeholder={'Cliente: Tem como chamar o cliente pelo número do pedido?\nTécnico: Hoje o sistema de vocês não tem essa função.'} />
      <p className="text-xs text-slate-500">Comece cada fala com "Cliente:" ou "Técnico:". {mensagens.length} mensagem(ns) reconhecida(s).</p>
      <div className="flex gap-2">
        <button className="botao-primario" disabled={!mensagens.length} onClick={salvar}>Salvar conversa</button>
        <button className="botao-secundario" onClick={() => setAberto(false)}>Cancelar</button>
      </div>
      {msg && <p className="text-xs text-red-600">{msg}</p>}
    </div>
  )
}
