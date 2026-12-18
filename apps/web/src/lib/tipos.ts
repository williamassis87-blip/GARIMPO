export type Status = 'nova' | 'contatado' | 'fechou' | 'perdida'
export type Origem = 'base' | 'publico' | 'suporte' | 'comercial'
export type Urgencia = 'alta' | 'media' | 'baixa'
export type Papel = 'admin' | 'vendedor'

export interface Perfil {
  user_id: string
  revenda_id: string
  papel: Papel
  nome: string | null
  email: string | null
}

export interface LinhaRelatorio {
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
}

export interface Ligacao {
  oportunidade_id: string
  cliente_id: string
  cliente_nome: string
  produto: string
  origem: Origem
  urgencia: Urgencia
  motivo: string
  evidencia: string
  mensagem_vendedor: string
  status: Status
  criado_em: string
}
