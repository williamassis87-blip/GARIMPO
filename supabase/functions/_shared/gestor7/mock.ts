// Gestor7Client simulado: dados fictícios e determinísticos, no mesmo formato da interface.
import type { AssinaturaG7, ChamadoG7, ClienteG7, ConfigRevenda, Gestor7Client } from './client.ts'

const CLIENTES: ClienteG7[] = [
  { id: '1001', nome: 'Restaurante Simulado Alfa', cnpj: '00.000.101/0001-01', cidade: 'São Paulo', bairro: 'Moema', segmento: 'Pizzaria', cliente_desde: '2021-04-01', valor_mensal: 279.8 },
  { id: '1002', nome: 'Lanchonete Simulada Beta', cnpj: '00.000.102/0001-02', cidade: 'Campinas', bairro: 'Centro', segmento: 'Lanchonete', cliente_desde: '2023-09-15', valor_mensal: 189.9 },
]
const ASSINATURAS: Record<string, AssinaturaG7[]> = {
  '1001': [{ produto: 'PDV Colibri', valor_mensal: 189.9, ativa: true }, { produto: 'Qnow', valor_mensal: 89.9, ativa: true }],
  '1002': [{ produto: 'PDV Colibri', valor_mensal: 189.9, ativa: true }, { produto: 'Cannoli', ativa: false }],
}
const CHAMADOS: ChamadoG7[] = [{
  id: 'G7-CH-1', cliente_id: '1002', encerrado_em: '2026-12-10T15:00:00-03:00',
  mensagens: [
    { autor: 'cliente', texto: 'Os pedidos do iFood demoram para aparecer na cozinha.', enviado_em: '2026-12-10T14:40:00-03:00' },
    { autor: 'tecnico', texto: 'Reiniciei a integração, deve normalizar.', enviado_em: '2026-12-10T14:55:00-03:00' },
  ],
}]

export class Gestor7Mock implements Gestor7Client {
  async listarClientes(_r: ConfigRevenda) { return structuredClone(CLIENTES) }
  async listarAssinaturas(_r: ConfigRevenda, clienteId: string) { return structuredClone(ASSINATURAS[clienteId] ?? []) }
  async listarChamados(_r: ConfigRevenda, desde: string) {
    return structuredClone(CHAMADOS.filter((c) => !c.encerrado_em || c.encerrado_em >= desde))
  }
  async buscarChamado(_r: ConfigRevenda, id: string) { return structuredClone(CHAMADOS.find((c) => c.id === id) ?? null) }
}
