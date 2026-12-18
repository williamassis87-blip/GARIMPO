// Triagem (Haiku 5.5) e análise (Sonnet 5.5) pela Message Batches API (metade do preço; resultado em até 24h).
// Saída sempre em JSON estruturado + validação zod. Regras do Garimpo aplicadas depois, fora da IA.
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { Confianca, Conversa, ItemCatalogo, Oportunidade } from '../../../supabase/functions/_shared/tiflux/tipos.ts'
import { evidenciaEstaNaFonte, normalizar } from '../../../supabase/functions/_shared/regras.ts'

export const MODELO_TRIAGEM = 'claude-haiku-5-5'
export const MODELO_ANALISE = 'claude-sonnet-5-5'
// US$ por milhão de tokens (preço cheio); lote paga 50%.
const PRECO: Record<string, { e: number; s: number }> = {
  [MODELO_TRIAGEM]: { e: 0.10, s: 0.50 },
  [MODELO_ANALISE]: { e: 2.00, s: 10.00 },
}
export const custoLote = (modelo: string, entrada: number, saida: number) =>
  ((entrada * PRECO[modelo].e + saida * PRECO[modelo].s) / 1_000_000) * 0.5

const MAX_CARACTERES = 12_000 // por conversa; conversas maiores ficam com o começo e o fim

export function textoDaConversa(c: Conversa): string {
  const linhas = c.mensagens.map((m) => `${m.autor === 'cliente' ? 'CLIENTE' : 'TÉCNICO'}: ${m.texto}`)
  let t = linhas.join('\n')
  if (t.length > MAX_CARACTERES) t = t.slice(0, MAX_CARACTERES / 2) + '\n[…trecho omitido…]\n' + t.slice(-MAX_CARACTERES / 2)
  return t
}

const catalogoTexto = (cat: ItemCatalogo[]) => cat.map((p) => `- ${p.produto}: ${p.descricao}. Sinais: ${p.sinais}`).join('\n')

// ── Triagem ─────────────────────────────────────────────────────────────────────────────
const SIS_TRIAGEM = `Você faz a triagem de conversas de suporte de uma revenda de sistemas para restaurantes.
Diga se a fala do CLIENTE tem algum sinal de que ele pode precisar de um dos produtos do catálogo
(dor, pedido, pergunta sobre recurso, expansão, nova loja, evento). Ignore saudações, mensagens automáticas,
assinaturas e problemas técnicos comuns sem relação com o catálogo. Na dúvida, responda que não tem sinal.`

const esquemaTriagem = {
  type: 'object', additionalProperties: false, required: ['tem_sinal', 'sinal'],
  properties: { tem_sinal: { type: 'boolean' }, sinal: { type: 'string', description: 'até 15 palavras; vazio se não houver' } },
}
const Triagem = z.object({ tem_sinal: z.boolean(), sinal: z.string() })

// ── Análise ─────────────────────────────────────────────────────────────────────────────
const SIS_ANALISE = `Você é o analista do Garimpo. Lê conversas de suporte entre uma revenda de sistemas para restaurantes
e um cliente, e encontra oportunidades de venda que os técnicos não perceberam.

Regras obrigatórias:
1. Só sugira produtos do catálogo, com o nome exatamente como está.
2. Toda oportunidade precisa de evidência: um trecho COPIADO LITERALMENTE de uma fala do CLIENTE, sem mudar nenhuma palavra.
   Sem trecho, sem oportunidade.
3. Informe de qual conversa veio a evidência (conversa_id exatamente como aparece).
4. Prefira poucas oportunidades boas a muitas fracas. Lista vazia é uma resposta válida.
5. Confiança: "alta" se a dor é clara e repetida ou tem prazo (evento, nova loja); "media" se é clara mas pontual;
   "baixa" se é só um indício.
6. No máximo 3 oportunidades por cliente. Não sugira o mesmo produto duas vezes.
7. "motivo": 1 a 2 linhas, em português do Brasil, explicando por que esse cliente precisa disso agora.`

const esquemaAnalise = {
  type: 'object', additionalProperties: false, required: ['oportunidades'],
  properties: {
    oportunidades: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['produto', 'conversa_id', 'motivo', 'evidencia', 'confianca'],
        properties: {
          produto: { type: 'string' }, conversa_id: { type: 'string' }, motivo: { type: 'string' },
          evidencia: { type: 'string' }, confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] },
        },
      },
    },
  },
}
const Analise = z.object({
  oportunidades: z.array(z.object({
    produto: z.string(), conversa_id: z.string(), motivo: z.string().min(5), evidencia: z.string().min(3),
    confianca: z.enum(['alta', 'media', 'baixa']),
  })),
})
type Sugestao = z.infer<typeof Analise>['oportunidades'][number]

// ── Lotes ───────────────────────────────────────────────────────────────────────────────
export interface Uso { modelo: string; entrada: number; saida: number; custo: number; ok: number; falhas: number }

type Pedido = Anthropic.Messages.Batches.BatchCreateParams.Request

async function rodarLote(claude: Anthropic, pedidos: Pedido[], modelo: string, aoProgredir: (t: string) => void) {
  const lote = await claude.messages.batches.create({ requests: pedidos })
  aoProgredir(`lote ${lote.id} criado com ${pedidos.length} pedidos`)
  let b = lote
  while (b.processing_status !== 'ended') {
    await new Promise((r) => setTimeout(r, 30_000))
    b = await claude.messages.batches.retrieve(lote.id)
    aoProgredir(`processando: ${b.request_counts.processing}, prontos: ${b.request_counts.succeeded}, erros: ${b.request_counts.errored}`)
  }
  const uso: Uso = { modelo, entrada: 0, saida: 0, custo: 0, ok: 0, falhas: 0 }
  const respostas = new Map<string, unknown>()
  for await (const r of await claude.messages.batches.results(lote.id)) {
    if (r.result.type !== 'succeeded') { uso.falhas++; continue }
    const m = r.result.message
    uso.entrada += m.usage.input_tokens + (m.usage.cache_read_input_tokens ?? 0) + (m.usage.cache_creation_input_tokens ?? 0)
    uso.saida += m.usage.output_tokens
    // Recusa ou corte: na dúvida, não cria (o pedido conta como falha e não gera oportunidade).
    if (m.stop_reason === 'refusal' || m.stop_reason === 'max_tokens') { uso.falhas++; continue }
    const texto = m.content.filter((c) => c.type === 'text').map((c) => (c as { text: string }).text).join('')
    try { respostas.set(r.custom_id, JSON.parse(texto)); uso.ok++ } catch { uso.falhas++ }
  }
  uso.custo = custoLote(modelo, uso.entrada, uso.saida)
  return { respostas, uso }
}

export async function triar(claude: Anthropic, conversas: Conversa[], catalogo: ItemCatalogo[], log: (t: string) => void) {
  const sistema = `${SIS_TRIAGEM}\n\nCatálogo:\n${catalogoTexto(catalogo)}`
  const pedidos: Pedido[] = conversas.map((c, i) => ({
    custom_id: `t${i}`,
    params: {
      model: MODELO_TRIAGEM, max_tokens: 2000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: esquemaTriagem } },
      system: [{ type: 'text', text: sistema, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: textoDaConversa(c) }],
    },
  }))
  const { respostas, uso } = await rodarLote(claude, pedidos, MODELO_TRIAGEM, (t) => log(`[triagem] ${t}`))
  const comSinal = conversas.filter((_, i) => {
    const r = Triagem.safeParse(respostas.get(`t${i}`))
    return r.success && r.data.tem_sinal
  })
  return { comSinal, uso }
}

/** Agrupa por cliente (id do Tiflux; sem id, por nome; sem nome, a conversa fica sozinha). */
export function agruparPorCliente(conversas: Conversa[]): Conversa[][] {
  const grupos = new Map<string, Conversa[]>()
  for (const c of conversas) {
    const chave = c.cliente.id != null ? `id:${c.cliente.id}` : c.cliente.nome ? `nome:${normalizar(c.cliente.nome)}` : c.id
    grupos.set(chave, [...(grupos.get(chave) ?? []), c])
  }
  return [...grupos.values()]
}

export async function analisar(claude: Anthropic, grupos: Conversa[][], catalogo: ItemCatalogo[], log: (t: string) => void) {
  const sistema = `${SIS_ANALISE}\n\nCatálogo:\n${catalogoTexto(catalogo)}`
  const pedidos: Pedido[] = grupos.map((g, i) => ({
    custom_id: `a${i}`,
    params: {
      model: MODELO_ANALISE, max_tokens: 8000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: esquemaAnalise } },
      system: [{ type: 'text', text: sistema, cache_control: { type: 'ephemeral' } }],
      messages: [{
        role: 'user',
        content: `Cliente: ${g[0].cliente.nome ?? '(sem nome)'}\n\n` +
          g.map((c) => `<conversa id="${c.id}" origem="${c.origem}" data="${c.inicio.slice(0, 10)}">\n${textoDaConversa(c)}\n</conversa>`).join('\n\n'),
      }],
    },
  }))
  const { respostas, uso } = await rodarLote(claude, pedidos, MODELO_ANALISE, (t) => log(`[análise] ${t}`))
  const sugestoes = grupos.map((_, i) => {
    const r = Analise.safeParse(respostas.get(`a${i}`))
    return r.success ? r.data.oportunidades : []
  })
  return { sugestoes, uso }
}

// ── Regras do Garimpo sobre a sugestão da IA ────────────────────────────────────────────
export interface Descarte { cliente: string; produto: string; motivo: string }
const PESO: Record<Confianca, number> = { alta: 0, media: 1, baixa: 2 }

export function validar(grupo: Conversa[], sugestoes: Sugestao[], catalogo: ItemCatalogo[]) {
  const porNome = new Map(catalogo.map((p) => [normalizar(p.produto), p.produto]))
  const aprovadas: Oportunidade[] = []
  const descartes: Descarte[] = []
  const nome = grupo[0].cliente.nome ?? '(sem nome)'
  for (const s of sugestoes) {
    const produto = porNome.get(normalizar(s.produto))
    const conversa = grupo.find((c) => c.id === s.conversa_id)
    const motivo = !produto ? 'produto fora do catálogo'
      : !conversa ? 'conversa citada não existe'
      : !evidenciaEstaNaFonte(s.evidencia, conversa.mensagens.filter((m) => m.autor === 'cliente').map((m) => m.texto)) ? 'evidência não encontrada na fala do cliente'
      : aprovadas.some((a) => a.produto === produto) ? 'produto repetido para o cliente'
      : null
    if (motivo) { descartes.push({ cliente: nome, produto: s.produto, motivo }); continue }
    aprovadas.push({
      cliente_id: conversa!.cliente.id, cliente: nome, documento: conversa!.cliente.documento, produto: produto!,
      motivo: s.motivo, evidencia: s.evidencia, confianca: s.confianca, conversa_id: conversa!.id,
      origem: conversa!.origem, numero: conversa!.numero, data: conversa!.inicio,
    })
  }
  aprovadas.sort((a, b) => PESO[a.confianca] - PESO[b.confianca])
  for (const x of aprovadas.splice(3)) descartes.push({ cliente: nome, produto: x.produto, motivo: 'acima de 3 por cliente' })
  return { aprovadas, descartes }
}
