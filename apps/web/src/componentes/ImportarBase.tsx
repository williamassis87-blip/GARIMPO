import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { converterBase, MODELO_CSV, type ResultadoLeitura } from '../lib/csv'

interface Resultado {
  clientes_novos: number; clientes_atualizados: number; assinaturas: number
  erros: { linha: number; erro: string }[]
  produtos_sem_vinculo: { produto: string; clientes: number }[]
}

export default function ImportarBase({ aoImportar }: { aoImportar: () => void }) {
  const [leitura, setLeitura] = useState<ResultadoLeitura | null>(null)
  const [arquivo, setArquivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const escolher = async (f: File | undefined) => {
    setResultado(null); setErro(null)
    if (!f) return
    setArquivo(f.name)
    const buf = await f.arrayBuffer()
    // Excel no Brasil costuma salvar em Windows-1252; tenta UTF-8 e cai para latin1 se aparecer "�".
    let texto = new TextDecoder('utf-8').decode(buf)
    if (texto.includes('\uFFFD')) texto = new TextDecoder('windows-1252').decode(buf)
    setLeitura(converterBase(texto))
  }

  const importar = async () => {
    if (!leitura) return
    setEnviando(true); setErro(null)
    const { data, error } = await supabase.rpc('importar_base', { p_linhas: leitura.linhas })
    setEnviando(false)
    if (error) { setErro(error.message); return }
    setResultado(data as Resultado)
    setLeitura(null)
    aoImportar()
  }

  const baixarModelo = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + MODELO_CSV], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'modelo-base-garimpo.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="cartao space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Importar base de clientes (CSV)</h2>
          <p className="text-xs text-slate-500">Colunas: cliente, CNPJ, cidade, bairro, segmento, produtos assinados (separados por |), valor mensal, cliente desde, e-mail do vendedor. Reimportar atualiza, não duplica.</p>
        </div>
        <button className="botao-secundario" onClick={baixarModelo}><Download size={14} /> Modelo</button>
      </div>
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-600 hover:border-slate-400">
        <Upload size={16} /> {arquivo || 'Escolher arquivo .csv'}
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
      </label>

      {leitura && (
        <div className="space-y-2 text-sm">
          {leitura.faltaNome ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">Não achei a coluna do nome do cliente (use "cliente" ou "nome").</p>
          ) : (
            <>
              <p><strong>{leitura.linhas.length}</strong> linhas lidas. Prévia:</p>
              <div className="max-h-48 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-2">Cliente</th><th className="p-2">Cidade</th><th className="p-2">Produtos</th><th className="p-2 text-right">Mensal</th></tr></thead>
                  <tbody>
                    {leitura.linhas.slice(0, 8).map((l, i) => (
                      <tr key={i} className="border-t border-slate-100"><td className="p-2">{l.nome || <em className="text-red-600">sem nome</em>}</td><td className="p-2">{l.cidade}</td><td className="p-2">{l.produtos.join(', ')}</td><td className="p-2 text-right">{l.valor_mensal ?? ''}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!!leitura.colunasIgnoradas.length && <p className="text-xs text-slate-500">Colunas ignoradas: {leitura.colunasIgnoradas.join(', ')}</p>}
              <button className="botao-primario" onClick={importar} disabled={enviando}>{enviando ? 'Importando…' : `Importar ${leitura.linhas.length} clientes`}</button>
            </>
          )}
        </div>
      )}

      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      {resultado && (
        <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          {resultado.clientes_novos} novos, {resultado.clientes_atualizados} atualizados, {resultado.assinaturas} assinaturas.
          {!!resultado.erros.length && <span className="text-red-700"> {resultado.erros.length} linha(s) com erro: {resultado.erros.map((e) => `linha ${e.linha} (${e.erro})`).join('; ')}</span>}
          {!!resultado.produtos_sem_vinculo.length && <span className="block font-medium text-amber-800">⚠️ Há produtos sem vínculo com o portfólio — resolva abaixo antes de diagnosticar.</span>}
        </div>
      )}
    </section>
  )
}
