import type { Oportunidade } from '../../../supabase/functions/_shared/tiflux/tipos.ts'

const celula = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV para Excel em português: separador ";" e BOM UTF-8. Última coluna em branco para o time avaliar. */
export function gerarCsv(ops: Oportunidade[]): string {
  const cab = ['confiança', 'cliente', 'CNPJ', 'produto sugerido', 'por quê', 'trecho da conversa', 'origem', 'nº ticket/chat', 'data', 'é real? (sim/não)', 'comentário do time']
  const linhas = ops.map((o) => [o.confianca, o.cliente, o.documento, o.produto, o.motivo, o.evidencia, o.origem, o.numero, o.data.slice(0, 10), '', ''].map(celula).join(';'))
  return '\uFEFF' + [cab.join(';'), ...linhas].join('\r\n') + '\r\n'
}
