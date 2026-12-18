export type Autor = 'cliente' | 'tecnico'

export interface Mensagem { autor: Autor; texto: string; data: string }

/** Uma conversa normalizada (ticket ou chat), já sem HTML e com dados sensíveis mascarados. */
export interface Conversa {
  id: string                 // "ticket:123" | "chat:456"
  origem: 'ticket' | 'chat'
  numero: number             // número do ticket ou id do chat no Tiflux
  titulo: string | null
  cliente: { id: number | null; nome: string | null; documento: string | null }
  inicio: string
  mensagens: Mensagem[]
}

export interface ItemCatalogo { produto: string; descricao: string; sinais: string }

export type Confianca = 'alta' | 'media' | 'baixa'

export interface Oportunidade {
  cliente_id: number | null
  cliente: string
  documento: string | null
  produto: string
  motivo: string
  evidencia: string
  confianca: Confianca
  conversa_id: string
  origem: 'ticket' | 'chat'
  numero: number
  data: string
}
