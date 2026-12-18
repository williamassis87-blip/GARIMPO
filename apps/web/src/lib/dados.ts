import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Evento, Oportunidade, Status } from './tipos'

const numOuNulo = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** Todas as oportunidades visíveis ao usuário (a RLS filtra por revenda e vendedor). */
export function useOportunidades() {
  const [linhas, setLinhas] = useState<Oportunidade[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null)

  const recarregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('relatorio_oportunidades')
      .select('*')
      .order('criado_em', { ascending: false })
      .range(0, 4999)
    if (error) setErro(error.message)
    setLinhas((data ?? []).map((l) => ({
      ...l,
      valor_fechado: numOuNulo(l.valor_fechado),
      valor_potencial: numOuNulo(l.valor_potencial),
      preco_mensal: numOuNulo(l.preco_mensal),
      preco_implantacao: numOuNulo(l.preco_implantacao),
    })) as Oportunidade[])
    setAtualizadoEm(new Date())
    setCarregando(false)
  }, [])

  useEffect(() => { recarregar() }, [recarregar])

  return { linhas, carregando, erro, recarregar, atualizadoEm }
}

export async function mudarStatus(id: string, status: Status, opcoes: { valor?: number; motivo?: string } = {}) {
  const { error } = await supabase.rpc('atualizar_oportunidade', {
    p_id: id, p_status: status, p_valor: opcoes.valor ?? null, p_motivo: opcoes.motivo ?? null,
  })
  if (error) throw new Error(error.message)
}

export async function historico(oportunidadeId: string): Promise<Evento[]> {
  const { data } = await supabase.from('oportunidade_eventos')
    .select('id, oportunidade_id, status_de, status_para, user_id, criado_em')
    .eq('oportunidade_id', oportunidadeId).order('criado_em')
  return (data ?? []) as Evento[]
}

/** Converte "1.234,56", "R$ 890" ou "890.5" em número. */
export function lerValor(texto: string): number | null {
  const t = texto.replace(/R\$|\s/g, '')
  if (!t) return null
  const v = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(v) && v > 0 ? v : null
}
