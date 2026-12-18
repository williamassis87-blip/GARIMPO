import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useOportunidades } from '../lib/dados'
import { useSessao } from '../lib/sessao'
import type { Origem, Status, Urgencia } from '../lib/tipos'
import { corStatus, corUrgencia, data, reais, rotuloOrigem, rotuloStatus, rotuloUrgencia } from '../lib/formato'
import AcoesStatus from '../componentes/AcoesStatus'

export default function Oportunidades() {
  const { linhas, carregando, recarregar } = useOportunidades()
  const { perfil } = useSessao()
  const [status, setStatus] = useState<Status | ''>('')
  const [origem, setOrigem] = useState<Origem | ''>('')
  const [urgencia, setUrgencia] = useState<Urgencia | ''>('')
  const [vendedor, setVendedor] = useState('')

  const vendedores = useMemo(() => [...new Set(linhas.map((l) => l.vendedor))].sort(), [linhas])
  const filtradas = linhas.filter((l) =>
    (!status || l.status === status) && (!origem || l.origem === origem) &&
    (!urgencia || l.urgencia === urgencia) && (!vendedor || l.vendedor === vendedor))

  const contagem = (s: Status) => linhas.filter((l) => l.status === s).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Oportunidades</h1>
        <p className="text-sm text-slate-500">Funil completo. Mude o status e registre o valor fechado.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(['nova', 'contatado', 'fechou', 'perdida'] as Status[]).map((s) => (
          <button key={s} onClick={() => setStatus(status === s ? '' : s)}
            className={`cartao text-left transition ${status === s ? 'ring-2 ring-slate-900' : ''}`}>
            <div className="text-xs text-slate-500">{rotuloStatus[s]}</div>
            <div className="text-xl font-semibold tabular-nums">{contagem(s)}</div>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <select className="campo" value={origem} onChange={(e) => setOrigem(e.target.value as Origem | '')}>
          <option value="">Todas as origens</option>
          {(Object.keys(rotuloOrigem) as Origem[]).map((o) => <option key={o} value={o}>{rotuloOrigem[o]}</option>)}
        </select>
        <select className="campo" value={urgencia} onChange={(e) => setUrgencia(e.target.value as Urgencia | '')}>
          <option value="">Todas as urgências</option>
          {(Object.keys(rotuloUrgencia) as Urgencia[]).map((u) => <option key={u} value={u}>{rotuloUrgencia[u]}</option>)}
        </select>
        {perfil?.papel === 'admin' && (
          <select className="campo" value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
            <option value="">Todos os vendedores</option>
            {vendedores.map((v) => <option key={v}>{v}</option>)}
          </select>
        )}
      </div>
      {carregando ? <p className="text-slate-500">Carregando…</p> : (
        <div className="cartao overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="p-3">Cliente / produto</th><th className="p-3">Origem</th><th className="p-3">Urgência</th><th className="p-3">Status</th><th className="p-3">Vendedor</th><th className="p-3 text-right">Valor</th><th className="p-3">Ações</th></tr>
            </thead>
            <tbody>
              {filtradas.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 align-top hover:bg-slate-50">
                  <td className="p-3">
                    <Link to={`/carteira/${l.cliente_id}`} className="font-medium hover:underline">{l.cliente}</Link>
                    <div className="text-xs text-slate-500">{l.produto} · criada {data(l.criado_em)}</div>
                  </td>
                  <td className="p-3 text-xs">{rotuloOrigem[l.origem]}</td>
                  <td className="p-3"><span className={`selo ${corUrgencia[l.urgencia]}`}>{rotuloUrgencia[l.urgencia]}</span></td>
                  <td className="p-3"><span className={`selo ${corStatus[l.status]}`}>{rotuloStatus[l.status]}</span></td>
                  <td className="p-3 text-xs">{l.vendedor}</td>
                  <td className="p-3 text-right tabular-nums">{l.valor_fechado ? reais(l.valor_fechado) : '—'}</td>
                  <td className="p-3"><AcoesStatus id={l.id} status={l.status} valorSugerido={l.valor_potencial} aoMudar={recarregar} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtradas.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Nenhuma oportunidade com esses filtros.</p>}
        </div>
      )}
    </div>
  )
}
