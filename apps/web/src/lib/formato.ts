import type { Origem, Status, Urgencia } from './tipos'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })
const num = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export const reais = (v: number | null | undefined) => brl.format(v ?? 0)
export const reaisCentavos = (v: number | null | undefined) => brlCentavos.format(v ?? 0)
export const percentual = (v: number) => (Number.isFinite(v) ? pct.format(v) : '—')
export const numero = (v: number) => (Number.isFinite(v) ? num.format(v) : '—')
export const data = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—')
export const dataHora = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '') : '—'
export const mesCurto = (d: Date) =>
  d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '').replace(' de ', '/')

/** "hoje", "ontem", "há 3 dias", "há 2 meses". */
export function relativo(v: string | null | undefined): string {
  if (!v) return '—'
  const dias = Math.floor((Date.now() - new Date(v).getTime()) / 86_400_000)
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'ontem'
  if (dias < 30) return `há ${dias} dias`
  const meses = Math.floor(dias / 30)
  return meses === 1 ? 'há 1 mês' : `há ${meses} meses`
}

export const rotuloOrigem: Record<Origem, string> = {
  base: 'Base de clientes', publico: 'Google', suporte: 'Suporte', comercial: 'Comercial',
}
/** O porquê da recomendação, em linguagem de vendedor. */
export const porqueOrigem: Record<Origem, string> = {
  base: 'Cliente não possui o produto',
  publico: 'Sinal em avaliações públicas',
  suporte: 'Necessidade registrada no suporte',
  comercial: 'Sinal na conversa comercial',
}
export const rotuloStatus: Record<Status, string> = {
  nova: 'Nova', contatado: 'Em contato', negociacao: 'Em negociação', fechou: 'Fechada', perdida: 'Perdida',
}
export const rotuloUrgencia: Record<Urgencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

/** Cor de texto/ponto por status — uma cor por significado, sem fundos coloridos. */
export const corStatus: Record<Status, string> = {
  nova: 'text-info', contatado: 'text-suave', negociacao: 'text-oportunidade', fechou: 'text-sucesso', perdida: 'text-fraco',
}
export const corUrgencia: Record<Urgencia, string> = {
  alta: 'text-atencao', media: 'text-oportunidade', baixa: 'text-fraco',
}

export const diasEntre = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000

export const iniciais = (nome: string | null | undefined) =>
  (nome ?? '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
