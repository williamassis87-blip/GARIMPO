import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Pendente { produto: string; clientes: number }

/** Produtos que vieram da fonte com nome diferente do portfólio. Sem vínculo, a lacuna fica errada. */
export default function VinculoProdutos({ itens, versao }: { itens: { id: string; produto: string }[]; versao: number }) {
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [escolha, setEscolha] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<string | null>(null)

  const carregar = () =>
    supabase.from('produtos_sem_vinculo').select('produto, clientes').order('clientes', { ascending: false })
      .then(({ data }) => setPendentes((data ?? []) as Pendente[]))
  useEffect(() => { carregar() }, [versao]) // eslint-disable-line react-hooks/exhaustive-deps

  const vincular = async (produto: string) => {
    const item = escolha[produto]
    if (!item) return
    const { data, error } = await supabase.rpc('vincular_produto', { p_produto: produto, p_item: item })
    setMsg(error ? error.message : `"${produto}" vinculado em ${data} assinatura(s).`)
    carregar()
  }

  return (
    <section className={`cartao ${pendentes.length ? 'border-amber-300 bg-amber-50/40' : ''}`}>
      <h2 className="font-semibold">Vínculo de produtos</h2>
      <p className="mb-3 text-xs text-slate-500">Cada produto que vem da base precisa apontar para um item do portfólio. Sem isso, o Garimpo pode oferecer ao cliente algo que ele já tem.</p>
      {pendentes.length === 0 ? (
        <p className="text-sm text-green-700">✓ Todos os produtos da base estão vinculados.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {pendentes.map((p) => (
            <li key={p.produto} className="flex flex-wrap items-center gap-2">
              <span className="min-w-48 font-medium">"{p.produto}"</span>
              <span className="text-xs text-slate-500">{p.clientes} cliente(s) →</span>
              <select className="campo" value={escolha[p.produto] ?? ''} onChange={(e) => setEscolha({ ...escolha, [p.produto]: e.target.value })}>
                <option value="">Escolha o item do portfólio</option>
                {itens.map((i) => <option key={i.id} value={i.id}>{i.produto}</option>)}
              </select>
              <button className="botao-secundario" disabled={!escolha[p.produto]} onClick={() => vincular(p.produto)}>Vincular</button>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className="mt-2 text-xs text-slate-600">{msg}</p>}
    </section>
  )
}
