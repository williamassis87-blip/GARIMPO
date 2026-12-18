import { useState } from 'react'
import type { Status } from '../lib/tipos'
import { mudarStatus, pedirValorFechado } from '../lib/dados'

/** Botões para o vendedor mudar o status. Fechar exige valor. */
export default function AcoesStatus({ id, status, valorSugerido, aoMudar }: {
  id: string; status: Status; valorSugerido?: number | null; aoMudar: () => void
}) {
  const [ocupado, setOcupado] = useState(false)
  const mudar = async (novo: Status) => {
    let valor: number | undefined
    if (novo === 'fechou') {
      const v = pedirValorFechado(valorSugerido)
      if (v === null) return
      valor = v
    }
    setOcupado(true)
    try {
      await mudarStatus(id, novo, valor)
      aoMudar()
    } catch (e) {
      window.alert((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  if (status === 'fechou' || status === 'perdida') return null
  return (
    <div className="flex flex-wrap gap-2">
      {status === 'nova' && (
        <button disabled={ocupado} className="botao-secundario" onClick={() => mudar('contatado')}>Contatei</button>
      )}
      <button disabled={ocupado} className="botao bg-green-600 text-white hover:bg-green-700" onClick={() => mudar('fechou')}>Fechou</button>
      <button disabled={ocupado} className="botao-secundario" onClick={() => mudar('perdida')}>Perdida</button>
    </div>
  )
}
