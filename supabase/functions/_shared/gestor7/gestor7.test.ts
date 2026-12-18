// Rode com: node --experimental-strip-types supabase/functions/_shared/gestor7/gestor7.test.ts
import assert from 'node:assert/strict'
import { Gestor7Mock } from './mock.ts'
import { paraConversas, paraLinhasBase } from './client.ts'

const g7 = new Gestor7Mock()
const cfg = { subdominio: 'demo.gestor7.com.br', token: 'falso' }
const clientes = await g7.listarClientes(cfg)
const assin = new Map(await Promise.all(clientes.map(async (c) => [c.id, await g7.listarAssinaturas(cfg, c.id)] as const)))
const linhas = paraLinhasBase(clientes, assin)
assert.equal(linhas.length, 2)
assert.deepEqual(linhas[0].produtos, ['PDV Colibri', 'Qnow'])
assert.deepEqual(linhas[1].produtos, ['PDV Colibri'], 'assinatura inativa não entra')
assert.equal(linhas[0].id_externo, 'G7-1001')

assert.equal((await g7.listarChamados(cfg, '2026-12-11')).length, 0, 'filtra por data')
const chamados = await g7.listarChamados(cfg, '2026-12-01')
const convs = paraConversas(chamados, 'rev', new Map([['G7-1002', 'uuid-1002']]))
assert.equal(convs.length, 1)
assert.equal(convs[0].cliente_id, 'uuid-1002')
assert.equal(convs[0].origem, 'gestor7')
assert.equal(paraConversas(chamados, 'rev', new Map()).length, 0, 'chamado de cliente desconhecido é ignorado')
assert.equal((await g7.buscarChamado(cfg, 'G7-CH-1'))?.mensagens.length, 2)
console.log('gestor7: todos os testes passaram')
