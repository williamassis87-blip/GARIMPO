import { supabase } from './supabase'

export interface ResultadoDiagnostico {
  diagnostico_id?: string
  resumo?: string
  criadas?: number
  atualizadas?: number
  aprovadas?: { produto: string; origem: string; urgencia: string; ajustes: string[] }[]
  descartadas?: { produto: string; motivo_descarte: string }[]
  erro?: string
}

export async function diagnosticar(clienteId: string): Promise<ResultadoDiagnostico> {
  const { data, error } = await supabase.functions.invoke('diagnosticar-cliente', { body: { cliente_id: clienteId } })
  if (error) {
    // A função devolve { erro } com status de erro; tenta ler a mensagem.
    try {
      const corpo = await (error as { context?: Response }).context?.json()
      return { erro: corpo?.erro ?? error.message }
    } catch {
      return { erro: error.message }
    }
  }
  return data as ResultadoDiagnostico
}

/** Roda a carteira inteira com até 3 diagnósticos em paralelo. */
export async function diagnosticarCarteira(ids: string[], aoProgredir: (feitos: number, erros: string[]) => void) {
  let i = 0, feitos = 0
  const erros: string[] = []
  const trabalhador = async () => {
    while (i < ids.length) {
      const id = ids[i++]
      const r = await diagnosticar(id)
      if (r.erro) erros.push(r.erro)
      feitos++
      aoProgredir(feitos, erros)
      // Chave ausente ou sem permissão: não adianta continuar.
      if (r.erro && /Chave da Anthropic|administrador/.test(r.erro)) { i = ids.length }
    }
  }
  await Promise.all([trabalhador(), trabalhador(), trabalhador()])
  return erros
}
