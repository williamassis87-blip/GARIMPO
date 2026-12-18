// Cliente da API v2 do Tiflux. Só rotas lidas na especificação oficial (docs/TIFLUX.md).
// Respeita o limite de 120 req/min com um intervalo mínimo entre chamadas e repete em 429/5xx.

const BASE = process.env.TIFLUX_BASE ?? 'https://api.tiflux.com/api/v2'
const INTERVALO_MS = 520 // ~115 req/min, abaixo do limite de 120

let ultima = 0
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function chamar<T>(rota: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const token = process.env.TIFLUX_TOKEN
  if (!token) throw new Error('Defina TIFLUX_TOKEN (token da API v2 do Tiflux da revenda).')
  const url = new URL(BASE + rota)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v))

  for (let tentativa = 1; ; tentativa++) {
    const espera = ultima + INTERVALO_MS - Date.now()
    if (espera > 0) await dormir(espera)
    ultima = Date.now()
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    if (r.ok) return (await r.json()) as T
    if ((r.status === 429 || r.status >= 500) && tentativa < 5) { await dormir(2000 * tentativa); continue }
    // Não registra corpo de resposta que possa conter conversa; só o necessário para depurar.
    const corpo = await r.text().catch(() => '')
    throw new Error(`Tiflux ${r.status} em ${rota}: ${corpo.slice(0, 200)}`)
  }
}

/** Percorre todas as páginas (offset = número da página, limit máx. 200). */
export async function todasAsPaginas<T>(rota: string, params: Record<string, string | number | undefined>, limite = 200): Promise<T[]> {
  const itens: T[] = []
  for (let pagina = 1; ; pagina++) {
    const lote = await chamar<T[]>(rota, { ...params, offset: pagina, limit: limite })
    if (!Array.isArray(lote) || lote.length === 0) break
    itens.push(...lote)
    if (lote.length < limite) break
  }
  return itens
}

// ── Formatos (apenas os campos que usamos; ver docs/TIFLUX.md) ─────────────────────────────
export interface TicketT7 {
  ticket_number: number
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

export const listarTickets = (desde: string, ate: string) =>
  todasAsPaginas<TicketT7>('/tickets', { filter_by: 'all', date_type: 'created_at', start_datetime: desde, end_datetime: ate })
export const respostasDoTicket = (n: number) => todasAsPaginas<RespostaT7>(`/tickets/${n}/answers`, {})
export const listarChats = (desde: string, ate: string) =>
  todasAsPaginas<ChatT7>('/chats/archived', {
    created_at_start: desde, created_at_end: ate, origins: 'whatsapp,whatsapp_web,gupshup,whatsapp_cloud', order_by: 'created_at',
  })
export const mensagensDoChat = (id: number) => todasAsPaginas<MensagemChatT7>(`/chats/${id}/messages`, {})
export const buscarCliente = (id: number) => chamar<ClienteT7>(`/clients/${id}`)
