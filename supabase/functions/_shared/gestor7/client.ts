// Conector do Gestor 7 (Cajamar NET). Interface estável; a implementação real (http.ts) só será escrita
// quando a documentação oficial da API chegar. Até lá, mock.ts responde no mesmo formato.
//
// Perguntas a responder na documentação, ANTES de escrever http.ts:
//  1. Quais campos trazem os produtos assinados (nome? código? existe catálogo)?
//  2. O chamado guarda o texto da conversa com o cliente, ou só título/status?
//  3. Há webhook de chamado encerrado, ou só consulta periódica?
//  4. Autenticação: token por revenda? Expira? Limite de requisições?

export interface ConfigRevenda {
  /** Ex.: automacao.gestor7.com.br */
  subdominio: string
  /** Lido do Supabase Vault pela Edge Function; nunca vem do código. */
  token: string
}

export interface ClienteG7 {
  id: string
  nome: string
  cnpj?: string
  cidade?: string
  bairro?: string
  segmento?: string
  cliente_desde?: string // AAAA-MM-DD
  valor_mensal?: number
}

export interface AssinaturaG7 {
  produto: string
  valor_mensal?: number
  desde?: string
  ativa: boolean
}

export interface ChamadoG7 {
  id: string
  cliente_id: string
  encerrado_em: string | null
  mensagens: { autor: 'cliente' | 'tecnico'; texto: string; enviado_em: string }[]
}

export interface Gestor7Client {
  listarClientes(revenda: ConfigRevenda): Promise<ClienteG7[]>
  listarAssinaturas(revenda: ConfigRevenda, clienteId: string): Promise<AssinaturaG7[]>
  listarChamados(revenda: ConfigRevenda, desde: string): Promise<ChamadoG7[]>
  buscarChamado(revenda: ConfigRevenda, id: string): Promise<ChamadoG7 | null>
}

/** Converte o que vem do Gestor 7 nas linhas aceitas por importar_base() no banco. */
export function paraLinhasBase(clientes: ClienteG7[], assinaturas: Map<string, AssinaturaG7[]>) {
  return clientes.map((c) => ({
    id_externo: `G7-${c.id}`,
    nome: c.nome, cnpj: c.cnpj, cidade: c.cidade, bairro: c.bairro, segmento: c.segmento,
    cliente_desde: c.cliente_desde, valor_mensal: c.valor_mensal,
    produtos: (assinaturas.get(c.id) ?? []).filter((a) => a.ativa).map((a) => a.produto),
  }))
}

/** Converte chamados no formato padrão de conversas do Garimpo (origem gestor7). */
export function paraConversas(chamados: ChamadoG7[], revendaId: string, clientePorIdExterno: Map<string, string>) {
  return chamados
    .filter((ch) => clientePorIdExterno.has(`G7-${ch.cliente_id}`))
    .map((ch) => ({
      revenda_id: revendaId,
      cliente_id: clientePorIdExterno.get(`G7-${ch.cliente_id}`)!,
      origem: 'gestor7' as const,
      id_externo: ch.id,
      encerrado_em: ch.encerrado_em,
      mensagens: ch.mensagens,
    }))
}
