// Edge Function: sincronizar-tiflux — chamada pelo pg_cron a cada 15 minutos.
// 1) Chats de WhatsApp finalizados desde a última rodada (o "webhook de chats" não serve: docs/TIFLUX.md).
// 2) Tickets que chegaram pelo webhook sem as respostas (API fora do ar, token ausente etc.).
// Autenticação: cabeçalho x-garimpo-cron = segredo guardado no Vault.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { novoClienteTiflux, type TicketT7 } from '../_shared/tiflux/api.ts'
import { chatParaConversa, ticketParaConversa } from '../_shared/tiflux/normalizar.ts'
import { garantirCliente, gravarConversa, iguaisSeguro } from '../_shared/tiflux/gravar.ts'

const LIMITE_CHAMADAS = 90 // por revenda e rodada: cabe no tempo da função e no limite de 120/min
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: segredo } = await admin.rpc('servico_segredo_cron')
  const recebido = req.headers.get('x-garimpo-cron') ?? ''
  if (!segredo || !recebido || !iguaisSeguro(recebido, segredo as string)) return json({ erro: 'Não autorizado.' }, 401)

  const { data: integracoes } = await admin.from('integracoes_tiflux').select('revenda_id, ultima_sync_chats_em').eq('ativo', true)
  const resumo: Record<string, unknown>[] = []

  for (const integ of integracoes ?? []) {
    const rev = integ.revenda_id as string
    const r = { revenda_id: rev, chats: 0, tickets_completados: 0, ignorados: 0, pendentes: false, erro: null as string | null }
    try {
      const { data: token } = await admin.rpc('servico_token_tiflux', { p_revenda: rev })
      if (!token) throw new Error('sem token')
      const api = novoClienteTiflux(token as string, undefined, 520)
      let chamadas = 0

      // 1. Chats finalizados desde a última rodada.
      const ate = new Date().toISOString().slice(0, 19) + 'Z'
      const desde = (integ.ultima_sync_chats_em ?? new Date(Date.now() - 86_400_000).toISOString()).slice(0, 19) + 'Z'
      const chats = await api.listarChatsFinalizados(desde, ate); chamadas++
      for (const chat of chats.slice().reverse()) { // mais antigos primeiro
        if (chamadas >= LIMITE_CHAMADAS) { r.pendentes = true; break }
        const msgs = await api.mensagensDoChat(chat.id); chamadas++
        const clienteId = await garantirCliente(admin, rev, chat.client)
        if (!clienteId) { r.ignorados++; continue }
        await gravarConversa(admin, rev, clienteId, chatParaConversa(chat, msgs), 'tiflux_chat',
          { id: chat.id, client: chat.client ?? null, created_at: chat.created_at, ticket: chat.ticket ?? null }, false)
        r.chats++
      }
      // Só avança o cursor se processou tudo (reprocessar é seguro: não duplica).
      if (!r.pendentes) await admin.from('integracoes_tiflux').update({ ultima_sync_chats_em: ate }).eq('revenda_id', rev)

      // 2. Tickets que ficaram sem as respostas.
      const { data: pendentes } = await admin.from('conversas').select('id, cliente_id, raw_payload')
        .eq('revenda_id', rev).eq('origem', 'tiflux_ticket').eq('precisa_sincronizar', true).limit(30)
      for (const p of pendentes ?? []) {
        if (chamadas >= LIMITE_CHAMADAS) { r.pendentes = true; break }
        const t = p.raw_payload as TicketT7
        const respostas = await api.respostasDoTicket(t.ticket_number); chamadas++
        await gravarConversa(admin, rev, p.cliente_id, ticketParaConversa(t, respostas), 'tiflux_ticket', p.raw_payload, false)
        r.tickets_completados++
      }
      await admin.from('integracoes_tiflux').update({ ultimo_erro: null, atualizado_em: new Date().toISOString() }).eq('revenda_id', rev)
    } catch (e) {
      r.erro = (e as Error).message.slice(0, 160)
      await admin.from('integracoes_tiflux').update({ ultimo_erro: `sincronização: ${r.erro}`, atualizado_em: new Date().toISOString() }).eq('revenda_id', rev)
    }
    resumo.push(r)
  }
  return json({ ok: true, revendas: resumo })
})
