// LGPD (briefing §8): para a IA vai só o necessário. CPF, cartão, e-mail e telefone são mascarados.
// CNPJ é dado da empresa (restaurante) e é mantido: identifica o cliente da revenda.

const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g
const CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g
const CARTAO = /\b(?:\d[ -]?){13,19}\b/g
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g
const TELEFONE = /(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g

export function mascarar(texto: string): string {
  // CNPJ é protegido antes das outras regras para não ser confundido com cartão/CPF.
  const guardados: string[] = []
  let t = texto.replace(CNPJ, (m) => { guardados.push(m); return `\u0000${guardados.length - 1}\u0000` })
  t = t.replace(EMAIL, '[e-mail]').replace(CPF, '[CPF]').replace(CARTAO, (m) => (m.replace(/\D/g, '').length >= 13 ? '[cartão]' : m))
    .replace(TELEFONE, '[telefone]')
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => guardados[Number(i)])
}
