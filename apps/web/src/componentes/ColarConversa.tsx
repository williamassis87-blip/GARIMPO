import { useState } from 'react'
import { MessageSquarePlus, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerConversa } from '../lib/conversa'

/** Admin cola uma conversa de suporte; ela entra no próximo diagnóstico como fonte "suporte". */
export default function ColarConversa({ clienteId, revendaId, aoSalvar }: { clienteId: string; revendaId: string; aoSalvar: () => void }) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const mensagens = lerConversa(texto)

  const salvar = async () => {
    const { error } = await supabase.from('conversas').insert({
      revenda_id: revendaId, cliente_id: clienteId, origem: 'manual',
      id_externo: `MANUAL-${Date.now()}`, encerrado_em: new Date().toISOString(), mensagens,
    })
    if (error) { setErro(error.message); return }
    setTexto(''); setAberto(false); aoSalvar()
  }

  return (
    <>
      <button className="btn-fantasma -mr-2 h-7 px-2 text-xs" onClick={() => { setAberto(true); setErro(null) }}><MessageSquarePlus size={13} /> Registrar conversa</button>
      {aberto && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 md:items-center" role="dialog" aria-modal="true" aria-label="Registrar conversa de suporte">
          <div className="w-full animate-entrarBaixo rounded-t-xl border border-borda bg-fundo2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:max-w-lg md:rounded-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Registrar conversa de suporte</h3>
              <button className="btn-icone -mr-2" onClick={() => setAberto(false)} aria-label="Fechar"><X size={16} /></button>
            </div>
            <textarea className="campo h-40 py-2 font-mono text-xs" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus
              placeholder={'Cliente: Tem como chamar o cliente pelo número do pedido?\nTécnico: Hoje o sistema de vocês não tem essa função.'} />
            <p className="mt-2 text-xs text-fraco">Comece cada fala com "Cliente:" ou "Técnico:". {mensagens.length} mensagem(ns) reconhecida(s). Entra no próximo diagnóstico.</p>
            {erro && <p className="mt-2 text-sm text-atencao">{erro}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secundario" onClick={() => setAberto(false)}>Cancelar</button>
              <button className="btn-primario" disabled={!mensagens.length} onClick={salvar}>Salvar conversa</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
