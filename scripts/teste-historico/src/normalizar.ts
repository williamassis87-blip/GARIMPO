import type { ChatT7, MensagemChatT7, RespostaT7, TicketT7 } from './tiflux.ts'
import type { Conversa, Mensagem } from './tipos.ts'
import { mascarar } from './mascarar.ts'

const ENTIDADES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }

export function semHtml(html: string | null | undefined): string {
  if (!html) return ''
  return html
    .replace(/<(br|\/p|\/div|\/li)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTIDADES[e] ?? ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

// Mensagens sem valor para achar venda (briefing §6): automáticas, saudações e assinaturas soltas.
const RUIDO = /^(ok|ok!|obrigad[oa]!?|bom dia!?|boa tarde!?|boa noite!?|ol[áa]!?|oi!?|certo!?|perfeito!?|de nada!?|👍|🙏)$/i
const AUTOMATICA = /(mensagem autom[aá]tica|n[aã]o responda este e-?mail|avalie (o|nosso) atendimento|seu ticket foi (aberto|encerrado|fechado)|protocolo de atendimento)/i

export function relevante(texto: string): boolean {
  const t = texto.trim()
  return t.length >= 3 && !RUIDO.test(t) && !AUTOMATICA.test(t)
}

function limpar(m: Mensagem[]): Mensagem[] {
  return m.map((x) => ({ ...x, texto: mascarar(x.texto) })).filter((x) => relevante(x.texto))
}

/**
 * Ticket + respostas. A abertura (`description`) é do cliente/solicitante.
 * Nas respostas, sem `user_id` = cliente [Confirmar na 1ª chamada real]; se o autor bater com o solicitante, também.
 */
export function ticketParaConversa(t: TicketT7, respostas: RespostaT7[]): Conversa {
  const solicitante = (t.requestor?.name ?? '').trim().toLowerCase()
  const msgs: Mensagem[] = []
  const abertura = semHtml(t.description)
  if (abertura) msgs.push({ autor: 'cliente', texto: abertura, data: t.created_at })
  for (const r of [...respostas].sort((a, b) => a.answer_time.localeCompare(b.answer_time))) {
    const ehCliente = r.user_id == null || (!!solicitante && (r.author ?? '').trim().toLowerCase() === solicitante)
    msgs.push({ autor: ehCliente ? 'cliente' : 'tecnico', texto: semHtml(r.name), data: r.answer_time })
  }
  return {
    id: `ticket:${t.ticket_number}`, origem: 'ticket', numero: t.ticket_number, titulo: t.title ?? null,
    cliente: { id: t.client?.id ?? null, nome: t.client?.name ?? null, documento: null },
    inicio: t.created_at, mensagens: limpar(msgs),
  }
}

/** Chat de WhatsApp: `author.type` client → cliente; attendant → técnico; robô/sistema é ignorado. */
export function chatParaConversa(c: ChatT7, mensagens: MensagemChatT7[]): Conversa {
  const msgs: Mensagem[] = []
  for (const m of [...mensagens].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (!m.text) continue
    const tipo = m.author?.type
    if (tipo !== 'client' && tipo !== 'attendant') continue
    msgs.push({ autor: tipo === 'client' ? 'cliente' : 'tecnico', texto: m.text, data: m.created_at })
  }
  return {
    id: `chat:${c.id}`, origem: 'chat', numero: c.id, titulo: c.ticket?.title ?? null,
    cliente: { id: c.client?.id ?? null, nome: c.client?.name ?? null, documento: null },
    inicio: c.created_at, mensagens: limpar(msgs),
  }
}

/** Conversa só serve se o cliente falou algo. */
export const temFalaDoCliente = (c: Conversa) => c.mensagens.some((m) => m.autor === 'cliente')
