// Rode com: node --experimental-strip-types apps/web/src/lib/csv.test.ts
import assert from 'node:assert/strict'
import { converterBase, dataBR, lerCSV, numeroBR } from './csv.ts'

assert.equal(numeroBR('R$ 1.234,56'), 1234.56)
assert.equal(numeroBR('350.5'), 350.5)
assert.equal(numeroBR(''), undefined)
assert.equal(dataBR('5/3/2022'), '2022-03-05')
assert.equal(dataBR('2022-03-05'), '2022-03-05')
assert.equal(dataBR('março'), undefined)
assert.deepEqual(lerCSV('a;b\n"x;y";"z ""q"""\r\n\n'), [['a', 'b'], ['x;y', 'z "q"']])

const r = converterBase('\uFEFFCliente;CNPJ;Produtos Assinados;Valor Mensal;Cliente Desde;Observação\n' +
  'Bar A;11.222.333/0001-44;PDV Colibri | Qnow;R$ 279,80;15/03/2022;vip\n' +
  'Bar B;;PDV Colibri;;;\n')
assert.equal(r.faltaNome, false)
assert.deepEqual(r.colunasIgnoradas, ['Observação'])
assert.deepEqual(r.linhas[0], { nome: 'Bar A', cnpj: '11.222.333/0001-44', produtos: ['PDV Colibri', 'Qnow'], valor_mensal: 279.8, cliente_desde: '2022-03-15' })
assert.deepEqual(r.linhas[1], { nome: 'Bar B', produtos: ['PDV Colibri'] })

const virgula = converterBase('nome,produtos\n"Bar C","PDV Colibri; Cannoli"\n')
assert.deepEqual(virgula.linhas[0].produtos, ['PDV Colibri', 'Cannoli'])
assert.equal(converterBase('foo;bar\n1;2').faltaNome, true)
console.log('csv: todos os testes passaram')
