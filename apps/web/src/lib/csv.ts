// Leitor de CSV da base de clientes. Aceita ; ou , como separador (Excel em português usa ;),
// cabeçalhos com ou sem acento, valores em R$ e datas dd/mm/aaaa.

export interface LinhaBase {
  id_externo?: string
  nome: string
  cnpj?: string
  cidade?: string
  bairro?: string
  segmento?: string
  cliente_desde?: string
  valor_mensal?: number
  vendedor_email?: string
  produtos: string[]
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const CAMPOS: Record<string, keyof LinhaBase> = {
  cliente: 'nome', nome: 'nome', 'nome do cliente': 'nome', 'razao social': 'nome', restaurante: 'nome',
  cnpj: 'cnpj', cidade: 'cidade', bairro: 'bairro', segmento: 'segmento',
  'produtos assinados': 'produtos', produtos: 'produtos', produto: 'produtos',
  'valor mensal': 'valor_mensal', valor: 'valor_mensal', mensalidade: 'valor_mensal',
  'cliente desde': 'cliente_desde', desde: 'cliente_desde', 'data de inicio': 'cliente_desde',
  vendedor: 'vendedor_email', 'email do vendedor': 'vendedor_email', 'e-mail do vendedor': 'vendedor_email',
  id: 'id_externo', codigo: 'id_externo', 'id externo': 'id_externo', id_externo: 'id_externo',
}

/** Quebra o texto em linhas e células, respeitando aspas. */
export function lerCSV(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '')
  const primeira = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let linha: string[] = [], campo = '', aspas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') aspas = false
      else campo += c
    } else if (c === '"') aspas = true
    else if (c === sep) { linha.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      linha.push(campo); campo = ''
      if (linha.some((x) => x.trim())) linhas.push(linha)
      linha = []
    } else campo += c
  }
  linha.push(campo)
  if (linha.some((x) => x.trim())) linhas.push(linha)
  return linhas
}

export function numeroBR(v: string): number | undefined {
  const s = v.replace(/R\$|\s/g, '')
  if (!s) return undefined
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : undefined
}

export function dataBR(v: string): string | undefined {
  const s = v.trim()
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  return undefined
}

export interface ResultadoLeitura { linhas: LinhaBase[]; colunasIgnoradas: string[]; faltaNome: boolean }

export function converterBase(texto: string): ResultadoLeitura {
  const [cab, ...corpo] = lerCSV(texto)
  if (!cab) return { linhas: [], colunasIgnoradas: [], faltaNome: true }
  const mapa = cab.map((h) => CAMPOS[semAcento(h)])
  const colunasIgnoradas = cab.filter((_, i) => !mapa[i]).map((h) => h.trim()).filter(Boolean)
  const linhas = corpo.map((cells) => {
    const l: LinhaBase = { nome: '', produtos: [] }
    cells.forEach((valor, i) => {
      const campo = mapa[i]
      const v = valor.trim()
      if (!campo || !v) return
      if (campo === 'produtos') l.produtos = v.split(/\s*[|,;+]\s*/).filter(Boolean)
      else if (campo === 'valor_mensal') l.valor_mensal = numeroBR(v)
      else if (campo === 'cliente_desde') l.cliente_desde = dataBR(v)
      else (l as unknown as Record<string, string>)[campo] = v
    })
    return l
  })
  return { linhas, colunasIgnoradas, faltaNome: !mapa.includes('nome') }
}

export const MODELO_CSV =
  'cliente;cnpj;cidade;bairro;segmento;produtos assinados;valor mensal;cliente desde;email do vendedor\n' +
  'Restaurante Exemplo;00.000.000/0001-00;São Paulo;Pinheiros;Pizzaria;PDV Colibri | Qnow;R$ 279,80;15/03/2022;vendedor@revenda.com.br\n'
