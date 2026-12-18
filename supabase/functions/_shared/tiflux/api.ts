// Cliente da API v2 do Tiflux — roda em Node (script do passo 1) e em Deno (Edge Functions).
// Só rotas lidas na especificação oficial (docs/TIFLUX.md). Respeita 120 req/min e repete em 429/5xx.

export const BASE_TIFLUX = 'https://api.tiflux.com/api/v2'
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class ErroTiflux extends Error {
  status: number
  constructor(status: number, rota: string, detalhe: string) {
    super(`Tiflux ${status} em ${rota}: ${detalhe}`)
    this.status = status
  }
}

// ── Formatos (apenas os campos que usamos; ver docs/TIFLUX.md) ─────────────────────────────
export interface TicketT7 {
  ticket_number: number
  status?: unknown
  stage?: unknown
  desk?: unknown
  last_answer_type?: string | null
  updated_at?: string
  title?: string | null
  description?: string | null
  client?: { id: number; name: string } | null
  requestor?: { name?: string | null; email?: string | null } | null
  created_at: string
}
export interface RespostaT7 {
  id: number
  answer_time: string
  author?: string | null
  user_id?: number | null
  name?: string | null // texto da resposta [Confirmar com chamada real]
}
export interface ChatT7 {
  id: number
  client?: { id: number; name: string } | null
  created_at: string
  ticket?: { number: number; title: string } | null
}
export interface MensagemChatT7 {
  id: string
  text: string | null
  direction?: 'inbound' | 'outbound'
  type?: string
  author?: { type?: string; name?: string | null } | null
  created_at: string
}
export interface ClienteT7 { id: number; name?: string; social?: string; social_revenue?: string | null; document?: string | null }


export function novoClienteTiflux(token: string, base = BASE_TIFLUX, intervaloMs = 520) {
  let ultima = 0
  async function chamar<T>(rota: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = new URL(base + rota)
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v))
    for (let tentativa = 1; ; tentativa++) {
      const espera = ultima + intervaloMs - Date.now()
      if (espera > 0) await dormir(espera)
      ultima = Date.now()
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
      if (r.ok) return (await r.json()) as T
      if ((r.status === 429 || r.status >= 500) && tentativa < 4) { await dormir(2000 * tentativa); continue }
      // Só o início do corpo: mensagens de erro da API, nunca conversa.
      throw new ErroTiflux(r.status, rota, (await r.text().catch(() => '')).slice(0, 200))
    }
  }
  /** offset = número da página (1, 2, ...) — confirmar na 1ª chamada real; limit máx. 200. */
  async function todasAsPaginas<T>(rota: string, params: Record<string, string | number | undefined>, limite = 200): Promise<T[]> {
    const itens: T[] = []
    for (let pagina = 1; ; pagina++) {
      const lote = await chamar<T[]>(rota, { ...params, offset: pagina, limit: limite })
      if (!Array.isArray(lote) || lote.length === 0) break
      itens.push(...lote)
      if (lote.length < limite) break
    }
    return itens
  }
  return {
    chamar,
    listarTickets: (desde: string, ate: string) =>
      todasAsPaginas<TicketT7>('/tickets', { filter_by: 'all', date_type: 'created_at', start_datetime: desde, end_datetime: ate }),
    respostasDoTicket: (n: number) => todasAsPaginas<RespostaT7>(`/tickets/${n}/answers`, {}),
    listarChatsFinalizados: (desde: string, ate: string) =>
      todasAsPaginas<ChatT7>('/chats/archived', {
        finished_at_start: desde, finished_at_end: ate, origins: 'whatsapp,whatsapp_web,gupshup,whatsapp_cloud', order_by: 'finished_at',
      }),
    listarChatsCriados: (desde: string, ate: string) =>
      todasAsPaginas<ChatT7>('/chats/archived', {
        created_at_start: desde, created_at_end: ate, origins: 'whatsapp,whatsapp_web,gupshup,whatsapp_cloud', order_by: 'created_at',
      }),
    mensagensDoChat: (id: number) => todasAsPaginas<MensagemChatT7>(`/chats/${id}/messages`, {}),
    buscarCliente: (id: number) => chamar<ClienteT7>(`/clients/${id}`),
  }
}
export type ClienteTiflux = ReturnType<typeof novoClienteTiflux>
