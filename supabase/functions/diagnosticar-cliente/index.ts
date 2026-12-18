// Edge Function: diagnosticar-cliente
// Recebe { cliente_id }, junta base + sinais públicos + chamados + portfólio, pede ao Claude
// as oportunidades e só grava o que passar nas regras de _shared/regras.ts.
// Chamada por: admin da revenda (JWT do usuário) ou rotina agendada (chave de serviço).

import Anthropic from 'npm:@anthropic-ai/sdk@1'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'
import { aplicarRegras, custoUSD, type SugestaoIA } from '../_shared/regras.ts'

const MODELO = 'claude-opus-5-5'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const Saida = z.object({
  resumo: z.string().min(10),
  oportunidades: z.array(z.object({
    produto: z.string().min(1),
    origem: z.enum(['base', 'publico', 'suporte']),
    motivo: z.string().min(5),
    evidencia: z.string().min(3),
    urgencia: z.enum(['alta', 'media', 'baixa']),
    mensagem_vendedor: z.string().min(5),
  })),
})
type Saida = z.infer<typeof Saida>

// Mesmo formato em JSON Schema para as saídas estruturadas da API.
const esquemaSaida = {
  type: 'object',
  additionalProperties: false,
  required: ['resumo', 'oportunidades'],
  properties: {
    resumo: { type: 'string', description: '2 a 3 frases sobre o cliente' },
    oportunidades: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['produto', 'origem', 'motivo', 'evidencia', 'urgencia', 'mensagem_vendedor'],
        properties: {
          produto: { type: 'string' },
          origem: { type: 'string', enum: ['base', 'publico', 'suporte'] },
          motivo: { type: 'string' },
          evidencia: { type: 'string' },
          urgencia: { type: 'string', enum: ['alta', 'media', 'baixa'] },
          mensagem_vendedor: { type: 'string' },
        },
      },
    },
  },
}

const SISTEMA = `Você é o analista do Garimpo. Ajuda vendedores de uma revenda de sistemas para restaurantes a decidir o que oferecer a cada cliente.

Regras (obrigatórias):
1. Só sugira produtos da lista "produtos que o cliente NÃO tem". Use o nome exatamente como está na lista.
2. Só crie oportunidade com evidência concreta. Na dúvida, não crie: alarme falso faz o vendedor ignorar o sistema. Lista vazia é uma resposta válida.
3. A evidência é sempre um trecho COPIADO LITERALMENTE de uma avaliação ou de um chamado (sem mudar nenhuma palavra), ou um dado da base (ex.: "Não assina Qnow; tem PDV desde 2021"). Nunca invente nem parafraseie.
4. origem = "publico" quando a evidência vem de avaliação; "suporte" quando vem de chamado; "base" quando é só o dado da base.
5. Urgência alta: quando há prazo (evento, nova unidade, data) ou dor repetida (várias avaliações sobre o mesmo problema no último mês). Lacuna da base sozinha é sempre baixa.
6. Use o campo "sinais de venda" de cada produto para ligar a dor ao produto.
7. No máximo 3 oportunidades, as mais fortes primeiro.
8. mensagem_vendedor: uma frase curta e prática para o vendedor ligar ("Ligue para ... e ofereça ... porque ...").
9. Escreva em português do Brasil.`

interface Contexto {
  cliente: Record<string, unknown>
  assinaturas: { produto: string; desde: string | null }[]
  lacunas: { portfolio_item_id: string; produto: string }[]
  portfolio: { produto: string; descricao: string | null; sinais_de_venda: string | null }[]
  avaliacoes: { texto: string; nota?: number; data?: string }[]
  chamados: { id_externo: string; encerrado_em: string | null; mensagens: { autor: string; texto: string }[] }[]
  nota_google: { nota: number | null; total: number | null } | null
}

function montarPedido(ctx: Contexto): string {
  const tem = ctx.assinaturas.map((a) => `- ${a.produto}${a.desde ? ` (desde ${a.desde})` : ''}`).join('\n') || '- (nenhum)'
  const falta = ctx.lacunas.map((l) => {
    const p = ctx.portfolio.find((x) => x.produto === l.produto)
    return `- ${l.produto}: ${p?.descricao ?? ''}. Sinais de venda: ${p?.sinais_de_venda ?? '—'}`
  }).join('\n')
  const avals = ctx.avaliacoes.length
    ? ctx.avaliacoes.map((a, i) => `[A${i + 1}]${a.nota ? ` (${a.nota}★)` : ''} ${a.texto}`).join('\n')
    : '(nenhuma avaliação coletada)'
  const chamados = ctx.chamados.length
    ? ctx.chamados.map((c) => `Chamado ${c.id_externo}${c.encerrado_em ? ` (encerrado ${c.encerrado_em.slice(0, 10)})` : ''}:\n` +
        c.mensagens.map((m) => `  ${m.autor}: ${m.texto}`).join('\n')).join('\n\n')
    : '(nenhum chamado recente)'
  const google = ctx.nota_google?.nota ? `Nota no Google: ${ctx.nota_google.nota} (${ctx.nota_google.total} avaliações)` : 'Nota no Google: não coletada'

  return `<cliente>
${JSON.stringify(ctx.cliente)}
${google}
</cliente>

<produtos_que_o_cliente_tem>
${tem}
</produtos_que_o_cliente_tem>

<produtos_que_o_cliente_NAO_tem>
${falta}
</produtos_que_o_cliente_NAO_tem>

<avaliacoes_ultimo_mes>
${avals}
</avaliacoes_ultimo_mes>

<chamados_de_suporte_recentes>
${chamados}
</chamados_de_suporte_recentes>

Analise este cliente e responda no formato pedido.`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  try {
    const { cliente_id } = await req.json().catch(() => ({}))
    if (typeof cliente_id !== 'string') return json({ erro: 'Informe cliente_id.' }, 400)

    const url = Deno.env.get('SUPABASE_URL')!
    const chaveServico = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(url, chaveServico, { auth: { persistSession: false } })

    // Quem chamou? Chave de serviço (rotina) ou admin da revenda dona do cliente.
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: cliente } = await admin.from('clientes')
      .select('id, revenda_id, nome, segmento, cidade, bairro, cliente_desde, valor_mensal, vendedor_id')
      .eq('id', cliente_id).maybeSingle()
    if (!cliente) return json({ erro: 'Cliente não encontrado.' }, 404)

    if (token !== chaveServico) {
      const { data: u } = await admin.auth.getUser(token)
      if (!u?.user) return json({ erro: 'Não autenticado.' }, 401)
      const { data: perfil } = await admin.from('usuarios_revenda')
        .select('revenda_id, papel, ativo').eq('user_id', u.user.id).maybeSingle()
      if (!perfil?.ativo || perfil.papel !== 'admin' || perfil.revenda_id !== cliente.revenda_id) {
        return json({ erro: 'Só o administrador da revenda pode gerar diagnósticos.' }, 403)
      }
    }

    const { data: revenda } = await admin.from('revendas').select('ativo').eq('id', cliente.revenda_id).single()
    if (!revenda?.ativo) return json({ erro: 'Revenda desativada.' }, 403)

    // Dados do cliente
    const umMes = new Date(Date.now() - 31 * 86_400_000).toISOString()
    const tresMeses = new Date(Date.now() - 92 * 86_400_000).toISOString()
    const [assin, lac, port, sinais, convs] = await Promise.all([
      admin.from('assinaturas').select('produto, desde').eq('cliente_id', cliente_id).eq('ativo', true),
      admin.from('lacunas').select('portfolio_item_id, produto').eq('cliente_id', cliente_id),
      admin.from('portfolio_itens').select('produto, descricao, sinais_de_venda').eq('revenda_id', cliente.revenda_id).eq('ativo', true),
      admin.from('sinais_publicos').select('nota, total_avaliacoes, avaliacoes, coletado_em').eq('cliente_id', cliente_id)
        .gte('coletado_em', umMes).order('coletado_em', { ascending: false }).limit(1),
      admin.from('conversas').select('id, id_externo, encerrado_em, mensagens').eq('cliente_id', cliente_id)
        .gte('encerrado_em', tresMeses).order('encerrado_em', { ascending: false }).limit(10),
    ])
    const sinal = sinais.data?.[0]
    const avaliacoes = ((sinal?.avaliacoes ?? []) as { texto?: string; text?: string; nota?: number; data?: string }[])
      .map((a) => ({ texto: a.texto ?? a.text ?? '', nota: a.nota, data: a.data })).filter((a) => a.texto)
    const chamados = (convs.data ?? []) as Contexto['chamados']
    const lacunas = (lac.data ?? []) as Contexto['lacunas']
    const fontesUsadas = ['base', ...(avaliacoes.length ? ['publico'] : []), ...(chamados.length ? ['suporte'] : [])]

    if (lacunas.length === 0) {
      const { data: d } = await admin.from('diagnosticos').insert({
        revenda_id: cliente.revenda_id, cliente_id, fontes_usadas: fontesUsadas,
        resumo: 'O cliente já assina todos os produtos ativos do portfólio.',
      }).select('id').single()
      return json({ diagnostico_id: d?.id, criadas: 0, atualizadas: 0, descartadas: [] })
    }

    const ctx: Contexto = {
      cliente: { nome: cliente.nome, segmento: cliente.segmento, cidade: cliente.cidade, bairro: cliente.bairro, cliente_desde: cliente.cliente_desde, valor_mensal: cliente.valor_mensal },
      assinaturas: assin.data ?? [], lacunas, portfolio: port.data ?? [], avaliacoes, chamados,
      nota_google: sinal ? { nota: sinal.nota, total: sinal.total_avaliacoes } : null,
    }

    // Chamada à IA: saída estruturada, validada com zod; uma nova tentativa se vier inválida.
    const chaveIA = Deno.env.get('ANTHROPIC_API_KEY')
    if (!chaveIA) return json({ erro: 'Chave da Anthropic não configurada (secret ANTHROPIC_API_KEY).' }, 503)
    const claude = new Anthropic({ apiKey: chaveIA })
    let saida: Saida | null = null
    let ultimoErro = ''
    for (let tentativa = 1; tentativa <= 2 && !saida; tentativa++) {
      const resp = await claude.beta.messages.create({
        model: MODELO,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: esquemaSaida } },
        system: SISTEMA,
        messages: [{ role: 'user', content: montarPedido(ctx) }],
      })

      const entrada = resp.usage.input_tokens + (resp.usage.cache_read_input_tokens ?? 0) + (resp.usage.cache_creation_input_tokens ?? 0)
      const saidaTok = resp.usage.output_tokens
      let erro: string | null = null

      if (resp.stop_reason === 'refusal') {
        erro = 'A IA recusou a análise.'
      } else if (resp.stop_reason === 'max_tokens') {
        erro = 'Resposta cortada (limite de tokens).'
      } else {
        const texto = resp.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('')
        try {
          const r = Saida.safeParse(JSON.parse(texto))
          if (r.success) saida = r.data
          else erro = 'JSON fora do formato: ' + r.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; ')
        } catch {
          erro = 'Resposta não é JSON válido.'
        }
      }
      if (erro) ultimoErro = erro
      await admin.from('uso_ia').insert({
        revenda_id: cliente.revenda_id, funcao: 'diagnosticar-cliente', modelo: resp.model,
        tokens_entrada: entrada, tokens_saida: saidaTok, custo_estimado: custoUSD(entrada, saidaTok),
        sucesso: !erro, erro,
      })
    }
    if (!saida) return json({ erro: `Diagnóstico falhou após 2 tentativas: ${ultimoErro}` }, 502)

    // Regras do Garimpo por cima da sugestão da IA.
    const { aprovadas, descartadas } = aplicarRegras(saida.oportunidades as SugestaoIA[], lacunas, {
      avaliacoes: avaliacoes.map((a) => a.texto),
      chamados: chamados.flatMap((c) => c.mensagens.map((m) => m.texto)),
    })

    const { data: diag, error: errDiag } = await admin.from('diagnosticos').insert({
      revenda_id: cliente.revenda_id, cliente_id, resumo: saida.resumo, fontes_usadas: fontesUsadas,
    }).select('id').single()
    if (errDiag) throw errDiag

    let criadas = 0, atualizadas = 0
    for (const a of aprovadas) {
      const campos = {
        diagnostico_id: diag.id, origem: a.origem, motivo: a.motivo, evidencia: a.evidencia,
        urgencia: a.urgencia, mensagem_vendedor: a.mensagem_vendedor,
      }
      // Não duplicar: oportunidade aberta para o mesmo cliente e produto é atualizada.
      const { data: aberta } = await admin.from('oportunidades').select('id')
        .eq('cliente_id', cliente_id).eq('portfolio_item_id', a.portfolio_item_id)
        .in('status', ['nova', 'contatado', 'negociacao']).maybeSingle()
      if (aberta) {
        await admin.from('oportunidades').update(campos).eq('id', aberta.id)
        atualizadas++
      } else {
        await admin.from('oportunidades').insert({
          ...campos, revenda_id: cliente.revenda_id, cliente_id, portfolio_item_id: a.portfolio_item_id,
          vendedor_id: cliente.vendedor_id, status: 'nova',
        })
        criadas++
      }
    }
    if (chamados.length) {
      await admin.from('conversas').update({ analisada_em: new Date().toISOString() }).in('id', chamados.map((c) => (c as unknown as { id: string }).id))
    }

    return json({
      diagnostico_id: diag.id, resumo: saida.resumo, criadas, atualizadas,
      aprovadas: aprovadas.map((a) => ({ produto: a.produto, origem: a.origem, urgencia: a.urgencia, ajustes: a.ajustes })),
      descartadas,
    })
  } catch (e) {
    console.error(e)
    return json({ erro: 'Erro interno ao diagnosticar.' }, 500)
  }
})
