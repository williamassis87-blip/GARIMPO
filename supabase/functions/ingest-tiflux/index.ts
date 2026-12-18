// Edge Function: ingest-tiflux — recebe o Webhook de Tickets do Tiflux.
// URL: /functions/v1/ingest-tiflux?revenda=<uuid>  ·  Tiflux envia "Authorization: Bearer <segredo da revenda>".
// O payload não traz o texto das respostas (docs/TIFLUX.md): buscamos pela API v2. Se a API falhar,
// a conversa é gravada com a abertura e marcada para a sincronização periódica completar.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { novoClienteTiflux, type TicketT7 } from '../_shared/tiflux/api.ts'
import { ticketParaConversa } from '../_shared/tiflux/normalizar.ts'
import { garantirCliente, gravarConversa, iguaisSeguro, payloadMinimo, sha256Hex } from '../_shared/tiflux/gravar.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405)
  const revendaId = new URL(req.url).searchParams.get('revenda') ?? ''
  if (!UUID.test(revendaId)) return json({ erro: 'Revenda inválida.' }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  // 1. Segredo da revenda (só o hash fica no banco).
  const segredo = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: revenda } = await admin.from('revendas').select('id, ativo, webhook_segredo_sha256').eq('id', revendaId).maybeSingle()
  if (!revenda?.webhook_segredo_sha256 || !segredo || !iguaisSeguro(await sha256Hex(segredo), revenda.webhook_segredo_sha256)) {
    return json({ erro: 'Não autorizado.' }, 401)
  }
  if (!revenda.ativo) return json({ erro: 'Revenda desativada.' }, 403)

  try {
    const ticket = (await req.json().catch(() => null)) as (TicketT7 & Record<string, unknown>) | null
    if (!ticket || typeof ticket.ticket_number !== 'number') return json({ erro: 'Payload sem ticket_number.' }, 400)

    // 2. Respostas pela API v2 (se a integração estiver configurada).
    let respostas = null
    const { data: token } = await admin.rpc('servico_token_tiflux', { p_revenda: revendaId })
    if (token) {
      try {
        respostas = await novoClienteTiflux(token as string, undefined, 0).respostasDoTicket(ticket.ticket_number)
      } catch (e) {
        await admin.from('integracoes_tiflux').update({ ultimo_erro: `webhook: ${(e as Error).message.slice(0, 120)}` }).eq('revenda_id', revendaId)
      }
    }

    // 3. Cliente e conversa (sem duplicar).
    const clienteId = await garantirCliente(admin, revendaId, ticket.client)
    if (!clienteId) return json({ ok: true, ignorado: 'ticket sem cliente vinculado' })
    const raw = payloadMinimo(ticket)
    const conversa = ticketParaConversa({ ...ticket, description: raw.description }, respostas ?? [])
    const r = await gravarConversa(admin, revendaId, clienteId, conversa, 'tiflux_ticket', raw, respostas === null)
    return json({ ok: true, conversa_id: r.id, mudou: r.mudou, respostas_completas: respostas !== null })
  } catch (e) {
    console.error('ingest-tiflux:', (e as Error).message) // sem payload no log (LGPD)
    return json({ erro: 'Falha ao gravar.' }, 500)
  }
})
