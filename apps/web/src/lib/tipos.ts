export type Status = 'nova' | 'contatado' | 'negociacao' | 'fechou' | 'perdida'
export type Origem = 'base' | 'publico' | 'suporte' | 'comercial'
export type Urgencia = 'alta' | 'media' | 'baixa'
export type Papel = 'admin' | 'vendedor'

export const ABERTOS: Status[] = ['nova', 'contatado', 'negociacao']
export const estaAberta = (s: Status) => ABERTOS.includes(s)

export interface Perfil {
  user_id: string
  revenda_id: string
  papel: Papel
  nome: string | null
  email: string | null
}

/** Uma linha da view relatorio_oportunidades (RLS aplicada). */
export interface Oportunidade {
  id: string
  cliente_id: string
  cliente: string
  segmento: string | null
  cidade: string | null
  produto: string
  origem: Origem
  urgencia: Urgencia
  status: Status
  vendedor_id: string | null
  vendedor: string
  valor_fechado: number | null
  valor_potencial: number | null
  criado_em: string
  contatado_em: string | null
  fechado_em: string | null
  perdido_em: string | null
  motivo: string
  evidencia: string
  mensagem_vendedor: string
  preco_mensal: number | null
  preco_implantacao: number | null
  motivo_perda: string | null
  atualizado_em: string
}
/** Mantido por compatibilidade com os relatórios. */
export type LinhaRelatorio = Oportunidade

export interface Evento {
  id: string
  oportunidade_id: string
  status_de: Status | null
  status_para: Status
  user_id: string | null
  criado_em: string
}
