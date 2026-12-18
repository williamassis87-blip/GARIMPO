// Grava clientes e conversas vindos do Tiflux, sem duplicar. Nunca registra texto de conversa em log.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Conversa } from './tipos.ts'
import { mascarar } from './mascarar.ts'
import { semHtml } from './normalizar.ts'
import type { TicketT7 } from './api.ts'

const digitos = (t: string | null | undefined) => (t ?? '').replace(/\D/g, '')

/** Cliente pela chave do briefing: id do Tiflux > CNPJ (casa com a base já importada) > cria novo. */
export async function garantirCliente(
  admin: SupabaseClient, revendaId: string,
  cli: { id: number; name?: string | null; social_revenue?: string | null } | null | undefined,
): Promise<string | null> {
  if (!cli?.id) return null
  const { data: porTiflux } = await admin.from('clientes').select('id')
    .eq('revenda_id', revendaId).eq('tiflux_cliente_id', cli.id).maybeSingle()
  if (porTiflux) return porTiflux.id

  const cnpj = digitos(cli.social_revenue)
  if (cnpj.length === 14) {
    const { data: comCnpj } = await admin.from('clientes').select('id, cnpj').eq('revenda_id', revendaId).not('cnpj', 'is', null)
    const achado = (comCnpj ?? []).find((c) => digitos(c.cnpj) === cnpj)
    if (achado) {
      await admin.from('clientes').update({ tiflux_cliente_id: cli.id }).eq('id', achado.id)
      return achado.id
    }
  }
  const { data: novo, error } = await admin.from('clientes').upsert({
    revenda_id: revendaId, id_externo: `TIFLUX-${cli.id}`, nome: cli.name ?? `Cliente Tiflux ${cli.id}`,
    cnpj: cnpj.length === 14 ? cli.social_revenue : null, tiflux_cliente_id: cli.id,
  }, { onConflict: 'revenda_id,id_externo' }).select('id').single()
  if (error) throw new Error(`Falha ao gravar cliente: ${error.message}`)
  return novo.id
}

/**
 * Payload mínimo guardado (LGPD: minimização). A abertura vai já sem HTML e mascarada,
 * para a sincronização conseguir remontar a conversa sem guardar o texto original.
 */
export function payloadMinimo(t: TicketT7 & Record<string, unknown>) {
  return {
    ticket_number: t.ticket_number, title: t.title ?? null, created_at: t.created_at,
    client: t.client ?? null, requestor: t.requestor?.name ? { name: t.requestor.name } : null,
    status: t.status ?? null, stage: t.stage ?? null, desk: t.desk ?? null,
    last_answer_type: t.last_answer_type ?? null, updated_at: t.updated_at ?? null,
    description: mascarar(semHtml(t.description)),
  }
}

/** Upsert da conversa; se o conteúdo mudou, volta para a fila da triagem. */
export async function gravarConversa(
  admin: SupabaseClient, revendaId: string, clienteId: string, c: Conversa,
  origem: 'tiflux_ticket' | 'tiflux_chat', raw: unknown, precisaSincronizar: boolean,
): Promise<{ id: string; mudou: boolean }> {
  const idExterno = String(c.numero)
  const mensagens = c.mensagens.map((m) => ({ autor: m.autor, texto: m.texto, enviado_em: m.data }))
  const { data: atual } = await admin.from('conversas').select('id, mensagens')
    .eq('revenda_id', revendaId).eq('origem', origem).eq('id_externo', idExterno).maybeSingle()
  const mudou = !atual || JSON.stringify(atual.mensagens) !== JSON.stringify(mensagens)
  const ultima = mensagens.at(-1)?.enviado_em ?? c.inicio
  const { data, error } = await admin.from('conversas').upsert({
    revenda_id: revendaId, cliente_id: clienteId, origem, id_externo: idExterno, encerrado_em: ultima,
    mensagens, raw_payload: raw, precisa_sincronizar: precisaSincronizar, atualizada_em: new Date().toISOString(),
    ...(mudou ? { triagem_status: 'pendente', triagem_sinal: null, analisada_em: null } : {}),
  }, { onConflict: 'revenda_id,origem,id_externo' }).select('id').single()
  if (error) throw new Error(`Falha ao gravar conversa: ${error.message}`)
  return { id: data.id, mudou }
}

export async function sha256Hex(texto: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Comparação em tempo constante (evita descobrir o segredo pelo tempo de resposta). */
export function iguaisSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}
