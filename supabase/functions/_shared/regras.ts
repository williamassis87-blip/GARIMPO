// Regras do diagnóstico que NÃO dependem da IA. A IA sugere; este módulo decide o que vira oportunidade.
// Princípio do briefing: na dúvida, não cria. Alarme falso faz o vendedor ignorar o sistema.

export type Origem = 'base' | 'publico' | 'suporte'
export type Urgencia = 'alta' | 'media' | 'baixa'

export interface SugestaoIA {
  produto: string
  origem: Origem
  motivo: string
  evidencia: string
  urgencia: Urgencia
  mensagem_vendedor: string
}

export interface Lacuna { portfolio_item_id: string; produto: string }

export interface Fontes {
  /** Textos de avaliações públicas do último mês. */
  avaliacoes: string[]
  /** Textos de mensagens de chamados de suporte recentes. */
  chamados: string[]
}

export interface Aprovada extends SugestaoIA { portfolio_item_id: string; ajustes: string[] }
export interface Descartada { produto: string; motivo_descarte: string }

export const MAX_OPORTUNIDADES = 3

/** Normaliza para comparação: minúsculas, sem acento, espaços únicos, sem aspas. */
export function normalizar(t: string): string {
  return t
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[“”"'‘’«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Evidência de avaliação/chamado precisa ser trecho copiado da fonte.
 * Aceita trechos separados por reticências; cada pedaço com 12+ caracteres precisa existir na fonte.
 */
export function evidenciaEstaNaFonte(evidencia: string, textos: string[]): boolean {
  const fonte = normalizar(textos.join(' \n '))
  const pedacos = evidencia.split(/…|\.\.\./).map(normalizar).filter((p) => p.length > 0)
  const relevantes = pedacos.filter((p) => p.length >= 12)
  if (relevantes.length === 0) return false
  return relevantes.every((p) => fonte.includes(p.replace(/[.,;:!?]+$/, '')))
}

export function aplicarRegras(sugestoes: SugestaoIA[], lacunas: Lacuna[], fontes: Fontes) {
  const porNome = new Map(lacunas.map((l) => [normalizar(l.produto), l]))
  const aprovadas: Aprovada[] = []
  const descartadas: Descartada[] = []
  const vistos = new Set<string>()

  for (const s of sugestoes) {
    const lacuna = porNome.get(normalizar(s.produto))
    if (!lacuna) {
      descartadas.push({ produto: s.produto, motivo_descarte: 'Produto fora do portfólio ou já assinado pelo cliente.' })
      continue
    }
    if (vistos.has(lacuna.portfolio_item_id)) {
      descartadas.push({ produto: s.produto, motivo_descarte: 'Produto repetido na mesma análise.' })
      continue
    }
    const ajustes: string[] = []
    let urgencia = s.urgencia

    if (s.origem === 'publico') {
      if (fontes.avaliacoes.length === 0 || !evidenciaEstaNaFonte(s.evidencia, fontes.avaliacoes)) {
        descartadas.push({ produto: s.produto, motivo_descarte: 'Evidência de avaliação não encontrada nas avaliações coletadas.' })
        continue
      }
    } else if (s.origem === 'suporte') {
      if (fontes.chamados.length === 0 || !evidenciaEstaNaFonte(s.evidencia, fontes.chamados)) {
        descartadas.push({ produto: s.produto, motivo_descarte: 'Evidência de chamado não encontrada nos chamados.' })
        continue
      }
    } else if (urgencia !== 'baixa') {
      // Lacuna da base sozinha é sempre urgência baixa.
      ajustes.push(`urgência ${urgencia} → baixa (só lacuna da base)`)
      urgencia = 'baixa'
    }

    vistos.add(lacuna.portfolio_item_id)
    aprovadas.push({ ...s, produto: lacuna.produto, urgencia, portfolio_item_id: lacuna.portfolio_item_id, ajustes })
  }

  // As mais fortes primeiro, no máximo 3.
  const peso: Record<Urgencia, number> = { alta: 0, media: 1, baixa: 2 }
  aprovadas.sort((a, b) => peso[a.urgencia] - peso[b.urgencia])
  for (const extra of aprovadas.splice(MAX_OPORTUNIDADES)) {
    descartadas.push({ produto: extra.produto, motivo_descarte: `Acima do limite de ${MAX_OPORTUNIDADES} por cliente.` })
  }
  return { aprovadas, descartadas }
}

/** Custo estimado em US$ (Claude Opus 5.5: US$ 4 / 1M entrada, US$ 20 / 1M saída). */
export function custoUSD(entrada: number, saida: number): number {
  return (entrada * 4 + saida * 20) / 1_000_000
}
