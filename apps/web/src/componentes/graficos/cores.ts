/**
 * Paleta categórica validada (ordem fixa, nunca cíclica). A cor segue a entidade, não a posição:
 * cada valor recebe um slot pela ordem estável do conjunto completo de dados, e o filtro não repinta.
 * Mais de 8 categorias: as 7 maiores + "Outros".
 */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const OUTROS = '#9ca3af'
export const SUPERFICIE = '#ffffff'
export const GRADE = '#e5e7eb'
export const TEXTO_2 = '#666666'
/** Rampa ordinal azul (passos 250 → 600) para etapas de funil. */
export const RAMPA_AZUL = ['#84b9f3', '#519ced', '#257de0', '#1b64be', '#1757ac']

export function mapaDeCores(valores: string[]): Record<string, string> {
  const unicos = [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return Object.fromEntries(unicos.map((v, i) => [v, i < SERIES.length ? SERIES[i] : OUTROS]))
}
