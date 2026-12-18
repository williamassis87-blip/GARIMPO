// Invólucro do cliente compartilhado (supabase/functions/_shared/tiflux/api.ts) para o script do passo 1.
import { novoClienteTiflux } from '../../../supabase/functions/_shared/tiflux/api.ts'
export * from '../../../supabase/functions/_shared/tiflux/api.ts'

const token = process.env.TIFLUX_TOKEN
let cliente: ReturnType<typeof novoClienteTiflux> | null = null
const api = () => {
  if (!token) throw new Error('Defina TIFLUX_TOKEN (token da API v2 do Tiflux da revenda).')
  return (cliente ??= novoClienteTiflux(token, process.env.TIFLUX_BASE))
}
export const listarTickets = (d: string, a: string) => api().listarTickets(d, a)
export const respostasDoTicket = (n: number) => api().respostasDoTicket(n)
export const listarChats = (d: string, a: string) => api().listarChatsCriados(d, a)
export const mensagensDoChat = (id: number) => api().mensagensDoChat(id)
export const buscarCliente = (id: number) => api().buscarCliente(id)
