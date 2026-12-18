// Rode com: node --experimental-strip-types supabase/functions/_shared/regras.test.ts
import assert from 'node:assert/strict'
import { aplicarRegras, evidenciaEstaNaFonte, type SugestaoIA } from './regras.ts'

const lacunas = [
  { portfolio_item_id: 'q', produto: 'Qnow' },
  { portfolio_item_id: 't', produto: 'Totem de autoatendimento' },
  { portfolio_item_id: 'c', produto: 'Cannoli' },
  { portfolio_item_id: 'm', produto: 'Módulo Ficha' },
]
const fontes = {
  avaliacoes: ['Esperei 40 minutos na fila do balcão, um absurdo.', 'Comida ótima mas a fila é enorme no sábado.'],
  chamados: ['Tem como chamar o cliente pelo número do pedido? No sábado a fila no balcão ficou enorme.'],
}
const s = (p: Partial<SugestaoIA>): SugestaoIA => ({
  produto: 'Qnow', origem: 'suporte', motivo: 'm', urgencia: 'alta', mensagem_vendedor: 'x',
  evidencia: 'Tem como chamar o cliente pelo número do pedido?', ...p,
})

// Evidência literal passa; inventada não.
assert.ok(evidenciaEstaNaFonte('"Esperei 40 minutos na fila do balcão"', fontes.avaliacoes))
assert.ok(evidenciaEstaNaFonte('esperei 40 minutos na FILA do balcao', fontes.avaliacoes), 'acento/caixa')
assert.ok(evidenciaEstaNaFonte('Esperei 40 minutos… a fila é enorme no sábado', fontes.avaliacoes), 'reticências')
assert.ok(!evidenciaEstaNaFonte('Esperei 2 horas na fila', fontes.avaliacoes), 'inventada')
assert.ok(!evidenciaEstaNaFonte('fila', fontes.avaliacoes), 'curta demais')

const r = aplicarRegras([
  s({}),                                                           // ok: suporte com evidência real
  s({ produto: 'PDV Colibri', origem: 'base' }),                   // fora das lacunas (já assina)
  s({ produto: 'Produto Inventado' }),                              // fora do portfólio
  s({ produto: 'Totem de autoatendimento', origem: 'publico', evidencia: 'Atendimento lento demais todo dia' }), // inventada
  s({ produto: 'Cannoli', origem: 'base', urgencia: 'alta', evidencia: 'Não assina Cannoli' }), // rebaixa para baixa
  s({ produto: 'qnow', urgencia: 'media' }),                        // repetido (caixa diferente)
  s({ produto: 'Módulo Ficha', origem: 'publico', urgencia: 'media', evidencia: 'a fila é enorme no sábado' }),
], lacunas, fontes)

assert.deepEqual(r.aprovadas.map((a) => [a.produto, a.urgencia]), [['Qnow', 'alta'], ['Módulo Ficha', 'media'], ['Cannoli', 'baixa']])
assert.deepEqual(r.aprovadas[2].ajustes, ['urgência alta → baixa (só lacuna da base)'])
assert.equal(r.descartadas.length, 4)

// Limite de 3.
const muitas = aplicarRegras(lacunas.map((l) => s({ produto: l.produto, origem: 'base', urgencia: 'baixa', evidencia: 'x' })), lacunas, fontes)
assert.equal(muitas.aprovadas.length, 3)
assert.match(muitas.descartadas[0].motivo_descarte, /limite/)

// Sem fontes, publico/suporte são descartados.
assert.equal(aplicarRegras([s({})], lacunas, { avaliacoes: [], chamados: [] }).aprovadas.length, 0)
console.log('regras: todos os testes passaram')
