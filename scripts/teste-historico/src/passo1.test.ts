import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mascarar } from '../../../supabase/functions/_shared/tiflux/mascarar.ts'
import { chatParaConversa, semHtml, temFalaDoCliente, ticketParaConversa } from '../../../supabase/functions/_shared/tiflux/normalizar.ts'
import { gerarCsv } from './csv.ts'
import { agruparPorCliente, custoLote, validar, MODELO_ANALISE } from './ia.ts'
import type { ItemCatalogo } from '../../../supabase/functions/_shared/tiflux/tipos.ts'

const f = JSON.parse(readFileSync(new URL('../fixtures/tiflux.json', import.meta.url), 'utf8'))
const catalogo: ItemCatalogo[] = JSON.parse(readFileSync(new URL('../catalogo.exemplo.json', import.meta.url), 'utf8'))

test('mascara CPF, cartão, e-mail e telefone; mantém CNPJ', () => {
  const t = mascarar('CPF 123.456.789-09, cartão 4111 1111 1111 1111, joao@x.com, (11) 98765-4321, CNPJ 12.345.678/0001-99')
  assert.equal(t, 'CPF [CPF], cartão [cartão], [e-mail], [telefone], CNPJ 12.345.678/0001-99')
})

test('remove HTML e entidades', () => {
  assert.equal(semHtml('<p>Oi&nbsp;<b>tudo</b></p><p>bem?</p>'), 'Oi tudo\nbem?')
})

test('ticket: abertura e respostas sem user_id são do cliente; ruído e dados sensíveis saem', () => {
  const c = ticketParaConversa(f.tickets[0], f.respostas['1001'])
  assert.deepEqual(c.mensagens.map((m) => m.autor), ['cliente', 'tecnico', 'cliente'], '"Obrigado!" é ruído e sai')
  assert.match(c.mensagens[0].texto, /\[CPF\]/)
  assert.match(c.mensagens[2].texto, /\[cartão\]/)
  assert.equal(c.id, 'ticket:1001')
})

test('chat: ignora robô e anexo sem texto; mascara contato', () => {
  const c = chatParaConversa(f.chats[0], f.mensagens['555'])
  assert.deepEqual(c.mensagens.map((m) => m.autor), ['cliente', 'tecnico'])
  assert.match(c.mensagens[0].texto, /\[e-mail\].*\[telefone\]/)
  assert.ok(temFalaDoCliente(c))
})

test('agrupa ticket e chat do mesmo cliente', () => {
  const convs = [ticketParaConversa(f.tickets[0], f.respostas['1001']), ticketParaConversa(f.tickets[1], f.respostas['1002']), chatParaConversa(f.chats[0], f.mensagens['555'])]
  const g = agruparPorCliente(convs)
  assert.equal(g.length, 2)
  assert.equal(g.find((x) => x[0].cliente.id === 337)!.length, 2)
})

test('regras: só catálogo, evidência literal da fala do cliente, sem repetir, máx. 3', () => {
  const grupo = [ticketParaConversa(f.tickets[0], f.respostas['1001']), chatParaConversa(f.chats[0], f.mensagens['555'])]
  const s = (p: Record<string, string>) => ({ produto: 'Totem de autoatendimento', conversa_id: 'ticket:1001', motivo: 'Fila no balcão.', evidencia: 'a fila no balcão ficou enorme', confianca: 'alta' as const, ...p })
  const r = validar(grupo, [
    s({}),
    s({ produto: 'Produto Inventado' }),
    s({ produto: 'Colibri Delivery', evidencia: 'quero vender no iFood amanhã' }),                 // evidência inventada
    s({ produto: 'Painel de pedidos', evidencia: 'vou verificar a configuração do caixa' }),       // fala do técnico, não do cliente
    s({ produto: 'Licença adicional (nova loja)', conversa_id: 'chat:555', evidencia: 'Vamos abrir a segunda loja em março', confianca: 'media' }),
    s({ produto: 'totem de AUTOATENDIMENTO' }),                                                     // repetido
    s({ produto: 'Qnow', conversa_id: 'chat:999' }),                                                // conversa inexistente
  ], catalogo)
  assert.deepEqual(r.aprovadas.map((a) => a.produto), ['Totem de autoatendimento', 'Licença adicional (nova loja)'])
  assert.deepEqual(r.descartes.map((d) => d.motivo).sort(), ['conversa citada não existe', 'evidência não encontrada na fala do cliente', 'evidência não encontrada na fala do cliente', 'produto fora do catálogo', 'produto repetido para o cliente'].sort())
})

test('CSV para Excel: BOM, ";" e aspas', () => {
  const csv = gerarCsv([{ cliente_id: 1, cliente: 'Bar; "do Zé"', documento: '12.345.678/0001-99', produto: 'Qnow', motivo: 'fila', evidencia: 'linha1\nlinha2', confianca: 'alta', conversa_id: 'ticket:1', origem: 'ticket', numero: 1, data: '2026-11-10T00:00:00Z' }])
  assert.ok(csv.startsWith('\uFEFFconfiança;cliente'))
  assert.match(csv, /"Bar; ""do Zé"""/)
  assert.match(csv, /"linha1\nlinha2"/)
})

test('custo do lote é metade do preço cheio', () => {
  assert.equal(custoLote(MODELO_ANALISE, 1_000_000, 100_000), (2 + 1) * 0.5)
})

test('cliente da API: paginação e repetição em 429, sem rede real', async () => {
  const { novoClienteTiflux } = await import('../../../supabase/functions/_shared/tiflux/api.ts')
  const chamadas: string[] = []
  let primeira429 = true
  const original = globalThis.fetch
  globalThis.fetch = (async (url: URL) => {
    chamadas.push(url.pathname + url.search)
    if (primeira429) { primeira429 = false; return new Response('', { status: 429 }) }
    const pagina = Number(url.searchParams.get('offset'))
    const itens = pagina === 1 ? Array.from({ length: 2 }, (_, i) => ({ id: i })) : pagina === 2 ? [{ id: 9 }] : []
    return new Response(JSON.stringify(itens), { status: 200 })
  }) as typeof fetch
  try {
    const api = novoClienteTiflux('x', 'https://exemplo.test/api/v2', 0)
    const r = await api.chamar<unknown[]>('/tickets')
    assert.ok(Array.isArray(r))
    const t = await (api as unknown as { listarTickets: (a: string, b: string) => Promise<unknown[]> }).listarTickets('a', 'b')
    assert.equal(t.length, 2, 'página com menos itens que o limite encerra a busca')
  } finally { globalThis.fetch = original }
})
