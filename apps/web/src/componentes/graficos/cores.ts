/**
 * Paleta categórica validada (ordem fixa, nunca cíclica). A cor segue a entidade, não a posição:
 * cada valor recebe um slot pela ordem estável do conjunto completo de dados, e o filtro não repinta.
 * Mais de 8 categorias: as 7 maiores + "Outros".
 */
// Valores vêm de variáveis CSS (index.css): o tema claro/escuro troca as cores sem repintar por posição.
export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--series-${n})`)
export const OUTROS = '#9ca3af'
export const SUPERFICIE = 'var(--surface-1)'
export const GRADE = 'var(--grid)'
export const TEXTO_2 = 'var(--text-secondary)'
/** Rampa ordinal azul (passos 250 → 600) para etapas de funil; legível nos dois fundos. */
export const RAMPA_AZUL = ['#84b9f3', '#519ced', '#257de0', '#1b64be', '#1757ac']

export function mapaDeCores(valores: string[]): Record<string, string> {
  const unicos = [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return Object.fromEntries(unicos.map((v, i) => [v, i < SERIES.length ? SERIES[i] : OUTROS]))
}
