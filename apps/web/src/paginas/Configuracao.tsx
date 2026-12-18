import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { reais } from '../lib/formato'
import ImportarBase from '../componentes/ImportarBase'
import VinculoProdutos from '../componentes/VinculoProdutos'

interface Item { id: string; produto: string; preco_mensal: number | null; preco_implantacao: number | null; sinais_de_venda: string | null; ativo: boolean }
interface Usuario { user_id: string; nome: string | null; email: string | null; papel: string }

export default function Configuracao() {
  const [itens, setItens] = useState<Item[]>([])
  const [equipe, setEquipe] = useState<Usuario[]>([])
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    supabase.from('portfolio_itens').select('*').order('produto').then(({ data }) => setItens((data ?? []) as Item[]))
    supabase.from('usuarios_revenda').select('user_id, nome, email, papel').order('nome').then(({ data }) => setEquipe((data ?? []) as Usuario[]))
  }, [])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Configuração</h1>
      <ImportarBase aoImportar={() => setVersao((v) => v + 1)} />
      <VinculoProdutos itens={itens} versao={versao} />
      <section className="cartao overflow-x-auto p-0">
        <h2 className="p-4 pb-2 font-semibold">Portfólio e sinais de venda</h2>
        <table className="w-full text-sm">
          <thead className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-3">Produto</th><th className="p-3 text-right">Mensal</th><th className="p-3 text-right">Implantação</th><th className="p-3">Sinais de venda</th></tr>
          </thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{i.produto}</td>
                <td className="p-3 text-right tabular-nums">{reais(i.preco_mensal)}</td>
                <td className="p-3 text-right tabular-nums">{reais(i.preco_implantacao)}</td>
                <td className="p-3 text-xs text-slate-600">{i.sinais_de_venda}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="cartao">
        <h2 className="mb-2 font-semibold">Equipe</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {equipe.map((u) => (
            <li key={u.user_id} className="flex justify-between py-2"><span>{u.nome} <span className="text-slate-500">{u.email}</span></span><span className="text-slate-500">{u.papel}</span></li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-slate-500">Edição do portfólio, convite de vendedores e conexão com o Gestor 7 entram na próxima etapa.</p>
    </div>
  )
}
