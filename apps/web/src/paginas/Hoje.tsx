import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useOportunidades } from '../lib/dados'
import type { Ligacao } from '../lib/tipos'
import { corStatus, corUrgencia, rotuloOrigem, rotuloStatus, rotuloUrgencia } from '../lib/formato'
import Indicadores from '../componentes/Indicadores'
import AcoesStatus from '../componentes/AcoesStatus'

export default function Hoje() {
  const { linhas, recarregar } = useOportunidades()
  const [ligacoes, setLigacoes] = useState<Ligacao[]>([])
  const [carregando, setCarregando] = useState(true)
  const [copiado, setCopiado] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const { data } = await supabase.rpc('ligacoes_de_hoje')
    setLigacoes((data ?? []) as Ligacao[])
    setCarregando(false)
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const copiar = async (l: Ligacao) => {
    await navigator.clipboard.writeText(`${l.cliente_nome} — ${l.produto}\n${l.mensagem_vendedor}\nMotivo: ${l.motivo}\nEvidência: ${l.evidencia}`)
    setCopiado(l.oportunidade_id)
    setTimeout(() => setCopiado(null), 1500)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hoje</h1>
        <p className="text-sm text-slate-500">Quem ligar, urgentes primeiro.</p>
      </div>
      <Indicadores linhas={linhas} />
      {carregando ? (
        <p className="text-slate-500">Carregando…</p>
      ) : ligacoes.length === 0 ? (
        <div className="cartao text-center text-slate-500">Nenhuma ligação pendente. 🎉</div>
      ) : (
        <ul className="space-y-3">
          {ligacoes.map((l) => (
            <li key={l.oportunidade_id} className="cartao">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link to={`/carteira/${l.cliente_id}`} className="font-semibold hover:underline">{l.cliente_nome}</Link>
                  <div className="text-sm text-slate-600">Oferecer <strong>{l.produto}</strong></div>
                </div>
                <div className="flex gap-1.5">
                  <span className={`selo ${corUrgencia[l.urgencia]}`}>{rotuloUrgencia[l.urgencia]}</span>
                  <span className={`selo ${corStatus[l.status]}`}>{rotuloStatus[l.status]}</span>
                  <span className="selo bg-slate-100 text-slate-600">{rotuloOrigem[l.origem]}</span>
                </div>
              </div>
              <p className="mt-2 text-sm">{l.motivo}</p>
              <blockquote className="mt-2 border-l-4 border-ouro-500 bg-ouro-50 px-3 py-1.5 text-sm italic text-slate-700">{l.evidencia}</blockquote>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button className="botao-secundario" onClick={() => copiar(l)}>
                  {copiado === l.oportunidade_id ? <><Check size={14} /> Copiado</> : <><Copy size={14} /> Copiar aviso</>}
                </button>
                <AcoesStatus id={l.oportunidade_id} status={l.status} aoMudar={() => { carregar(); recarregar() }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
