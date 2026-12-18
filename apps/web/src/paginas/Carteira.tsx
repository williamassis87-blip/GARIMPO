import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Sparkles } from 'lucide-react'
import { useSessao } from '../lib/sessao'
import { diagnosticarCarteira } from '../lib/diagnostico'
import { supabase } from '../lib/supabase'
import { reais } from '../lib/formato'

interface Cliente {
  id: string; nome: string; cidade: string | null; bairro: string | null; segmento: string | null
  valor_mensal: number | null
  assinaturas: { produto: string; ativo: boolean }[]
  sinais_publicos: { nota: number | null; coletado_em: string }[]
}

export default function Carteira() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [lacunas, setLacunas] = useState<Record<string, string[]>>({})
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(true)
  const { perfil } = useSessao()
  const [progresso, setProgresso] = useState<{ feitos: number; total: number; erros: string[] } | null>(null)

  const rodarCarteira = async () => {
    if (!window.confirm(`Gerar diagnóstico por IA para ${clientes.length} clientes? Cada análise tem custo de IA.`)) return
    setProgresso({ feitos: 0, total: clientes.length, erros: [] })
    await diagnosticarCarteira(clientes.map((c) => c.id), (feitos, erros) =>
      setProgresso({ feitos, total: clientes.length, erros: [...erros] }))
  }

  useEffect(() => {
    ;(async () => {
      const [{ data: cs }, { data: ls }] = await Promise.all([
        supabase.from('clientes')
          .select('id, nome, cidade, bairro, segmento, valor_mensal, assinaturas(produto, ativo), sinais_publicos(nota, coletado_em)')
          .order('nome'),
        supabase.from('lacunas').select('cliente_id, produto'),
      ])
      const mapa: Record<string, string[]> = {}
      for (const l of ls ?? []) (mapa[l.cliente_id] ??= []).push(l.produto)
      setClientes((cs ?? []) as Cliente[])
      setLacunas(mapa)
      setCarregando(false)
    })()
  }, [])

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase()
    return b ? clientes.filter((c) => `${c.nome} ${c.cidade} ${c.bairro} ${c.segmento}`.toLowerCase().includes(b)) : clientes
  }, [busca, clientes])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Carteira</h1>
          <p className="text-sm text-slate-500">{clientes.length} clientes</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {perfil?.papel === 'admin' && (
          <button className="botao-primario" onClick={rodarCarteira} disabled={!!progresso && progresso.feitos < progresso.total}>
            <Sparkles size={14} /> {progresso && progresso.feitos < progresso.total ? `Analisando ${progresso.feitos}/${progresso.total}…` : 'Diagnosticar carteira'}
          </button>
        )}
        <label className="relative">
          <Search size={16} className="absolute left-2.5 top-2 text-slate-400" />
          <input className="campo w-64 pl-8" placeholder="Buscar cliente, cidade, segmento" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        </div>
      </div>
      {progresso && progresso.feitos >= progresso.total && (
        <p className={`rounded-lg px-3 py-2 text-sm ${progresso.erros.length ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'}`}>
          Diagnóstico concluído: {progresso.total - progresso.erros.length} ok{progresso.erros.length ? `, ${progresso.erros.length} com erro (${progresso.erros[0]})` : ''}. Veja as oportunidades em Hoje.
        </p>
      )}
      {carregando ? <p className="text-slate-500">Carregando…</p> : (
        <div className="cartao overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="p-3">Cliente</th><th className="p-3">Tem</th><th className="p-3">Falta</th><th className="p-3">Google</th><th className="p-3 text-right">Mensal</th></tr>
            </thead>
            <tbody>
              {filtrados.map((c) => {
                const nota = [...c.sinais_publicos].sort((a, b) => b.coletado_em.localeCompare(a.coletado_em))[0]?.nota
                const tem = c.assinaturas.filter((a) => a.ativo)
                const falta = lacunas[c.id] ?? []
                return (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3">
                      <Link to={`/carteira/${c.id}`} className="font-medium hover:underline">{c.nome}</Link>
                      <div className="text-xs text-slate-500">{c.segmento} · {c.bairro}, {c.cidade}</div>
                    </td>
                    <td className="p-3 text-xs text-slate-600">{tem.map((a) => a.produto).join(', ') || '—'}</td>
                    <td className="p-3"><span className="selo bg-ouro-100 text-ouro-700">{falta.length} produtos</span></td>
                    <td className="p-3 tabular-nums">{nota ? `⭐ ${nota}` : '—'}</td>
                    <td className="p-3 text-right tabular-nums">{reais(c.valor_mensal)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
