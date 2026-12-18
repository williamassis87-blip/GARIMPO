// Passo 1 do briefing: teste com histórico.
//   coletar  → busca N dias de tickets e chats do Tiflux e grava dados/conversas.json (fica só nesta máquina)
//   analisar → triagem (Haiku) + análise (Sonnet) em lote → saida/oportunidades.csv e saida/relatorio.md
// Exemplos:
//   TIFLUX_TOKEN=... node --experimental-strip-types src/main.ts coletar --dias 90
//   ANTHROPIC_API_KEY=... node --experimental-strip-types src/main.ts analisar --catalogo catalogo.json --limite 50
//   node --experimental-strip-types src/main.ts coletar --fixtures   (sem rede, para testar)
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import Anthropic from '@anthropic-ai/sdk'
import * as T from './tiflux.ts'
import { chatParaConversa, temFalaDoCliente, ticketParaConversa } from '../../../supabase/functions/_shared/tiflux/normalizar.ts'
import { agruparPorCliente, analisar, triar, validar, type Descarte, type Uso } from './ia.ts'
import { gerarCsv } from './csv.ts'
import type { Conversa, ItemCatalogo, Oportunidade } from '../../../supabase/functions/_shared/tiflux/tipos.ts'

const args = process.argv.slice(2)
const etapa = args[0]
const opcao = (nome: string, padrao?: string) => { const i = args.indexOf(`--${nome}`); return i >= 0 ? args[i + 1] : padrao }
const flag = (nome: string) => args.includes(`--${nome}`)
const log = (t: string) => console.log(`${new Date().toLocaleTimeString('pt-BR')}  ${t}`)

async function coletar() {
  let conversas: Conversa[]
  if (flag('fixtures')) {
    const f = JSON.parse(await readFile(new URL('../fixtures/tiflux.json', import.meta.url), 'utf8'))
    conversas = [
      ...f.tickets.map((t: T.TicketT7) => ticketParaConversa(t, f.respostas[t.ticket_number] ?? [])),
      ...f.chats.map((c: T.ChatT7) => chatParaConversa(c, f.mensagens[c.id] ?? [])),
    ]
  } else {
    const dias = Number(opcao('dias', '90'))
    const ate = new Date(), desde = new Date(Date.now() - dias * 86_400_000)
    const [d, a] = [desde.toISOString().slice(0, 19) + 'Z', ate.toISOString().slice(0, 19) + 'Z']
    log(`Buscando tickets de ${d.slice(0, 10)} a ${a.slice(0, 10)}…`)
    const tickets = await T.listarTickets(d, a)
    log(`${tickets.length} tickets. Buscando respostas (1 chamada por ticket, ~115/min)…`)
    conversas = []
    for (const [i, t] of tickets.entries()) {
      conversas.push(ticketParaConversa(t, await T.respostasDoTicket(t.ticket_number)))
      if ((i + 1) % 50 === 0) log(`  ${i + 1}/${tickets.length} tickets`)
    }
    log('Buscando chats de WhatsApp arquivados…')
    const chats = await T.listarChats(d, a)
    log(`${chats.length} chats. Buscando mensagens…`)
    for (const [i, c] of chats.entries()) {
      conversas.push(chatParaConversa(c, await T.mensagensDoChat(c.id)))
      if ((i + 1) % 50 === 0) log(`  ${i + 1}/${chats.length} chats`)
    }
    // CNPJ de cada cliente (1 chamada por cliente distinto).
    const ids = [...new Set(conversas.map((c) => c.cliente.id).filter((x): x is number => x != null))]
    log(`Buscando CNPJ de ${ids.length} clientes…`)
    const docs = new Map<number, string | null>()
    for (const id of ids) {
      try { const c = await T.buscarCliente(id); docs.set(id, c.social_revenue ?? c.document ?? null) } catch { docs.set(id, null) }
    }
    for (const c of conversas) if (c.cliente.id != null) c.cliente.documento = docs.get(c.cliente.id) ?? null
  }
  await mkdir('dados', { recursive: true })
  await writeFile('dados/conversas.json', JSON.stringify(conversas))
  const uteis = conversas.filter(temFalaDoCliente)
  log(`Pronto: ${conversas.length} conversas (${uteis.length} com fala do cliente) em dados/conversas.json`)
  log(`Tickets: ${conversas.filter((c) => c.origem === 'ticket').length} · Chats: ${conversas.filter((c) => c.origem === 'chat').length} · ` +
    `Clientes distintos: ${new Set(uteis.map((c) => c.cliente.id ?? c.cliente.nome)).size}`)
}

async function analisarTudo() {
  const catalogo: ItemCatalogo[] = JSON.parse(await readFile(opcao('catalogo', 'catalogo.json')!, 'utf8'))
  let conversas: Conversa[] = JSON.parse(await readFile('dados/conversas.json', 'utf8'))
  conversas = conversas.filter(temFalaDoCliente)
  const limite = opcao('limite')
  if (limite) conversas = conversas.slice(0, Number(limite))
  log(`${conversas.length} conversas com fala do cliente · catálogo com ${catalogo.length} produtos`)

  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN && !process.env.ANTHROPIC_PROFILE) {
    console.error('Falta a chave da Anthropic: defina ANTHROPIC_API_KEY (ou entre com `ant auth login`).'); process.exit(1)
  }
  const claude = new Anthropic()
  const { comSinal, uso: usoT } = await triar(claude, conversas, catalogo, log)
  log(`Triagem: ${comSinal.length} de ${conversas.length} com sinal de venda`)
  const grupos = agruparPorCliente(comSinal)
  let usoA: Uso = { modelo: '', entrada: 0, saida: 0, custo: 0, ok: 0, falhas: 0 }
  const todas: Oportunidade[] = [], descartes: Descarte[] = []
  if (grupos.length) {
    const r = await analisar(claude, grupos, catalogo, log)
    usoA = r.uso
    grupos.forEach((g, i) => { const v = validar(g, r.sugestoes[i], catalogo); todas.push(...v.aprovadas); descartes.push(...v.descartes) })
  }
  const peso = { alta: 0, media: 1, baixa: 2 }
  todas.sort((a, b) => peso[a.confianca] - peso[b.confianca] || b.data.localeCompare(a.data))

  await mkdir('saida', { recursive: true })
  await writeFile('saida/oportunidades.csv', gerarCsv(todas))
  const custo = usoT.custo + usoA.custo
  const porMotivo = descartes.reduce<Record<string, number>>((m, d) => ({ ...m, [d.motivo]: (m[d.motivo] ?? 0) + 1 }), {})
  await writeFile('saida/relatorio.md', `# Teste com histórico — ${new Date().toLocaleString('pt-BR')}

- Conversas analisadas: ${conversas.length} (com fala do cliente)
- Com sinal na triagem: ${comSinal.length} · clientes analisados: ${grupos.length}
- **Oportunidades: ${todas.length}** (alta ${todas.filter((o) => o.confianca === 'alta').length}, média ${todas.filter((o) => o.confianca === 'media').length}, baixa ${todas.filter((o) => o.confianca === 'baixa').length})
- Descartadas pelas regras: ${descartes.length} ${JSON.stringify(porMotivo)}
- Falhas/recusas: triagem ${usoT.falhas}, análise ${usoA.falhas}

## Custo estimado (lote = 50% do preço)
| Etapa | Modelo | Tokens entrada | Tokens saída | US$ |
|---|---|---|---|---|
| Triagem | ${usoT.modelo} | ${usoT.entrada} | ${usoT.saida} | ${usoT.custo.toFixed(4)} |
| Análise | ${usoA.modelo || '—'} | ${usoA.entrada} | ${usoA.saida} | ${usoA.custo.toFixed(4)} |
| **Total** | | | | **${custo.toFixed(4)}** |

## Como avaliar
Abra \`oportunidades.csv\` no Excel e preencha a coluna "é real? (sim/não)" com o comercial da Plan.
Critério combinado para seguir ao passo 2: ver docs/PLANO-V1.md.
`)
  log(`Pronto: ${todas.length} oportunidades em saida/oportunidades.csv · custo estimado US$ ${custo.toFixed(4)}`)
}

if (etapa === 'coletar') await coletar()
else if (etapa === 'analisar') await analisarTudo()
else { console.log('Uso: main.ts coletar [--dias 90 | --fixtures]  |  main.ts analisar --catalogo catalogo.json [--limite 50]'); process.exit(1) }
