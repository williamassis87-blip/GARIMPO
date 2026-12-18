import type { Origem, Status, Urgencia } from './tipos'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })
const num = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export const reais = (v: number | null | undefined) => brl.format(v ?? 0)
export const reaisCentavos = (v: number | null | undefined) => brlCentavos.format(v ?? 0)
export const percentual = (v: number) => (Number.isFinite(v) ? pct.format(v) : '—')
export const numero = (v: number) => (Number.isFinite(v) ? num.format(v) : '—')
export const data = (v: string | null) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—')
export const mesCurto = (d: Date) =>
  d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '').replace(' de ', '/')

export const rotuloOrigem: Record<Origem, string> = {
  base: 'Base de clientes', publico: 'Google', suporte: 'Suporte', comercial: 'Comercial',
}
export const rotuloStatus: Record<Status, string> = {
  nova: 'Nova', contatado: 'Contatado', fechou: 'Fechou', perdida: 'Perdida',
}
export const rotuloUrgencia: Record<Urgencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

export const corUrgencia: Record<Urgencia, string> = {
  alta: 'bg-red-100 text-red-800', media: 'bg-amber-100 text-amber-800', baixa: 'bg-slate-100 text-slate-700',
}
export const corStatus: Record<Status, string> = {
  nova: 'bg-blue-100 text-blue-800', contatado: 'bg-violet-100 text-violet-800',
  fechou: 'bg-green-100 text-green-800', perdida: 'bg-slate-200 text-slate-600',
}

export const diasEntre = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000
