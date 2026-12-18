// Rode com: node --experimental-strip-types apps/web/src/lib/conversa.test.ts
import assert from 'node:assert/strict'
import { lerConversa } from './conversa.ts'

const d = new Date('2026-12-18T12:00:00Z')
const r = lerConversa('Cliente: a fila no sábado foi enorme\ncontinua aqui\n\nTécnico: vou ver\n[15/12 14:02] suporte: ok', d)
assert.deepEqual(r.map((m) => [m.autor, m.texto]), [['cliente', 'a fila no sábado foi enorme\ncontinua aqui'], ['tecnico', 'vou ver'], ['tecnico', 'ok']])
assert.deepEqual(lerConversa('15/12/2026 14:02 - Cliente: oi', d).map((m) => m.texto), ['oi'])
assert.deepEqual(lerConversa('texto solto sem marcador', d).map((m) => m.autor), ['cliente'])
assert.equal(lerConversa('   \n  ', d).length, 0)
console.log('conversa: todos os testes passaram')
