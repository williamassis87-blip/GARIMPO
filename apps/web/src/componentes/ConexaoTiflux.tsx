import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, KeyRound, Link2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { dataHora, relativo } from '../lib/formato'

interface Estado { ativo: boolean; ultima_sync_chats_em: string | null; ultimo_erro: string | null; atualizado_em: string }

/** Erro técnico → frase para quem administra a revenda. */
function erroLegivel(e: string): string {
  if (/\b401\b/.test(e)) return 'O Tiflux recusou o token (401). Gere um novo token de API v2 no Tiflux e salve aqui.'
  if (/\b403\b/.test(e)) return 'O token não tem permissão para ler tickets ou chats (403). Confira as permissões do usuário de API no Tiflux.'
  if (/\b429\b/.test(e)) return 'O Tiflux limitou as chamadas (429). A próxima sincronização tenta de novo.'
  if (/sem token/.test(e)) return 'Nenhum token salvo.'
  return 'Falha ao falar com o Tiflux. A próxima sincronização tenta de novo.'
}

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className="btn-fantasma h-8 px-2 text-xs" onClick={async () => { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1500) }}>
      {ok ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
    </button>
  )
}

/** Conecta a revenda ao Tiflux: token da API v2 (vai para o cofre) e segredo do webhook de tickets. */
export default function ConexaoTiflux() {
  const { perfil } = useSessao()
  const [estado, setEstado] = useState<Estado | null>(null)
  const [contagem, setContagem] = useState<{ total: number; pendentes: number } | null>(null)
  const [token, setToken] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [segredo, setSegredo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = async () => {
    const [{ data: e }, { count: total }, { count: pendentes }] = await Promise.all([
      supabase.from('integracoes_tiflux').select('ativo, ultima_sync_chats_em, ultimo_erro, atualizado_em').maybeSingle(),
      supabase.from('conversas').select('id', { count: 'exact', head: true }).in('origem', ['tiflux_ticket', 'tiflux_chat']),
      supabase.from('conversas').select('id', { count: 'exact', head: true }).eq('precisa_sincronizar', true),
    ])
    setEstado(e as Estado | null); setContagem({ total: total ?? 0, pendentes: pendentes ?? 0 })
  }
  useEffect(() => { carregar() }, [])

  // O Tiflux usa JWT: três partes separadas por ponto (confirmado na API real).
  const pareceJwt = /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token.trim())
  const salvarToken = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!pareceJwt) return setMsg({ ok: false, texto: 'Isso não parece um token da API v2 do Tiflux (são três partes separadas por ponto). Confira se copiou o token inteiro.' })
    setOcupado(true); setMsg(null)
    const { error } = await supabase.rpc('configurar_tiflux', { p_token: token })
    setOcupado(false)
    if (error) return setMsg({ ok: false, texto: error.message })
    setToken(''); await carregar()
    setMsg({ ok: true, texto: 'Token salvo no cofre. A primeira sincronização acontece em até 15 minutos.' })
  }
  const gerarSegredo = async () => {
    if (segredo === null && !window.confirm('Gerar um novo segredo invalida o anterior. Se o webhook já estiver configurado no Tiflux, será preciso atualizar lá também. Continuar?')) return
    const { data, error } = await supabase.rpc('gerar_segredo_webhook')
    if (error) return setMsg({ ok: false, texto: error.message })
    setSegredo(data as string)
  }

  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ingest-tiflux?revenda=${perfil?.revenda_id}`

  return (
    <section className="painel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divisor px-4 py-3">
        <h2 className="text-sm font-semibold">Conexão com o Tiflux</h2>
        <span className={`inline-flex items-center gap-1.5 text-xs ${estado?.ativo ? (estado.ultimo_erro ? 'text-atencao' : 'text-sucesso') : 'text-fraco'}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {!estado?.ativo ? 'Não conectado' : estado.ultimo_erro ? 'Com erro' : 'Conectado'}
        </span>
      </div>
      <div className="space-y-5 px-4 py-4">
        {estado?.ativo && (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-2xs text-fraco">Conversas recebidas</dt><dd className="num">{contagem?.total ?? '—'}</dd></div>
            <div><dt className="text-2xs text-fraco">Aguardando respostas</dt><dd className="num">{contagem?.pendentes ?? '—'}</dd></div>
            <div><dt className="text-2xs text-fraco">Última sincronização de chats</dt><dd title={dataHora(estado.ultima_sync_chats_em)}>{relativo(estado.ultima_sync_chats_em)}</dd></div>
            {estado.ultimo_erro && <div className="col-span-full text-xs text-atencao" title={estado.ultimo_erro}>{erroLegivel(estado.ultimo_erro)}</div>}
          </dl>
        )}

        <form onSubmit={salvarToken} className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium"><KeyRound size={14} className="text-fraco" /> 1. Token da API v2</div>
          <p className="text-xs text-suave">No Tiflux, gere o token do usuário com licença de API v2. Ele é guardado no cofre do banco e não aparece mais na tela.</p>
          <div className="flex gap-2">
            <input className="campo" type="password" autoComplete="off" placeholder={estado?.ativo ? 'Token salvo — cole outro para trocar' : 'Cole o token aqui'} value={token} onChange={(e) => setToken(e.target.value)} />
            <button className="btn-primario" disabled={ocupado || token.trim().length < 10}>Salvar</button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium"><Link2 size={14} className="text-fraco" /> 2. Webhook de tickets</div>
          <p className="text-xs text-suave">
            No Tiflux: Configurações › Mesa de Serviço › Automações › + Automação. Crie uma para "Ticket é aberto" e outra para
            "Ticket recebe nova resposta", com a ação "Disparar webhook", usando a URL e o token abaixo.
          </p>
          <div className="flex items-center gap-2 rounded-md border border-borda bg-fundo2 px-3 py-2">
            <code className="min-w-0 flex-1 truncate text-xs text-suave">{url}</code><Copiar texto={url} />
          </div>
          {segredo ? (
            <div className="rounded-md border border-oportunidade/40 bg-oportunidade/[0.06] px-3 py-2">
              <div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate text-xs">{segredo}</code><Copiar texto={segredo} /></div>
              <p className="mt-1 text-2xs text-suave">Copie agora: este token não será mostrado de novo. Cole no campo "Token" da automação.</p>
            </div>
          ) : (
            <button className="btn-secundario" onClick={gerarSegredo}>Gerar token do webhook</button>
          )}
        </div>
        {msg && <p className={`text-sm ${msg.ok ? 'text-sucesso' : 'text-atencao'}`}>{msg.texto}</p>}
        <p className="text-2xs text-fraco">Chats de WhatsApp não usam webhook: são buscados automaticamente a cada 15 minutos pela API.</p>
      </div>
    </section>
  )
}
