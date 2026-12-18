// Converte uma conversa colada (WhatsApp, e-mail, chamado) no formato padrão do Garimpo.
// Linhas que começam com "Cliente:" ou "Técnico:"/"Suporte:" abrem uma nova mensagem;
// as demais continuam a mensagem anterior. Sem marcador nenhum, o texto todo vira fala do cliente.

export interface Mensagem { autor: 'cliente' | 'tecnico'; texto: string; enviado_em: string }

const MARCA = /^\s*(?:\[[^\]]*\]\s*)?(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,?\s*\d{1,2}:\d{2}\s*-\s*)?(cliente|t[eé]cnico|suporte|atendente)\s*:\s*/i

export function lerConversa(texto: string, agora = new Date()): Mensagem[] {
  const msgs: Mensagem[] = []
  for (const linha of texto.split(/\r?\n/)) {
    const m = linha.match(MARCA)
    if (m) {
      const autor = /cliente/i.test(m[1]) ? 'cliente' : 'tecnico'
      msgs.push({ autor, texto: linha.slice(m[0].length).trim(), enviado_em: agora.toISOString() })
    } else if (linha.trim()) {
      if (msgs.length) msgs[msgs.length - 1].texto += '\n' + linha.trim()
      else msgs.push({ autor: 'cliente', texto: linha.trim(), enviado_em: agora.toISOString() })
    }
  }
  return msgs.filter((m) => m.texto)
}
