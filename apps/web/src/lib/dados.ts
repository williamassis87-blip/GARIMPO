import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { LinhaRelatorio, Status } from './tipos'

/** Todas as oportunidades visíveis ao usuário (a RLS filtra por revenda e vendedor). */
export function useOportunidades() {
  const [linhas, setLinhas] = useState<LinhaRelatorio[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    setCarregando(true)
    const { data, error } = await supabase
      .from('relatorio_oportunidades')
      .select('*')
      .order('criado_em', { ascending: false })
      .range(0, 4999)
    if (error) setErro(error.message)
    setLinhas((data ?? []).map((l) => ({
      ...l,
      valor_fechado: l.valor_fechado === null ? null : Number(l.valor_fechado),
      valor_potencial: l.valor_potencial === null ? null : Number(l.valor_potencial),
    })) as LinhaRelatorio[])
    setCarregando(false)
  }, [])

  useEffect(() => {
    recarregar()
  }, [recarregar])

  return { linhas, carregando, erro, recarregar }
}

export async function mudarStatus(id: string, status: Status, valor?: number) {
  const { error } = await supabase.rpc('atualizar_oportunidade', {
    p_id: id, p_status: status, p_valor: valor ?? null,
  })
  if (error) throw new Error(error.message)
}

/** Pede o valor fechado ao vendedor. Retorna null se cancelar. */
export function pedirValorFechado(sugestao?: number | null): number | null {
  const r = window.prompt('Valor fechado (R$):', sugestao ? String(sugestao) : '')
  if (r === null) return null
  const t = r.trim()
  const v = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  if (!Number.isFinite(v) || v <= 0) {
    window.alert('Valor inválido.')
    return null
  }
  return v
}
