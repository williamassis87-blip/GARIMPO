import { Navigate, Route, Routes } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import Layout from './componentes/Layout'
import Login from './paginas/Login'
import Hoje from './paginas/Hoje'
import Carteira from './paginas/Carteira'
import FichaCliente from './paginas/FichaCliente'
import Oportunidades from './paginas/Oportunidades'
import Relatorios from './paginas/Relatorios'
import Configuracao from './paginas/Configuracao'
import MinhaConta from './paginas/MinhaConta'

export default function App() {
  const { carregando, sessao, perfil, sair } = useSessao()

  if (carregando) {
    return <div className="grid h-screen place-items-center text-slate-500">Carregando…</div>
  }
  if (!sessao) return <Login />
  if (!perfil) {
    return (
      <div className="grid h-screen place-items-center p-6 text-center">
        <div className="cartao max-w-sm">
          <p className="font-medium">Seu usuário ainda não está vinculado a uma revenda.</p>
          <p className="mt-1 text-sm text-slate-500">Peça ao administrador da sua revenda para liberar o acesso.</p>
          <button className="botao-secundario mt-4" onClick={sair}>Sair</button>
        </div>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Hoje />} />
        <Route path="carteira" element={<Carteira />} />
        <Route path="carteira/:id" element={<FichaCliente />} />
        <Route path="oportunidades" element={<Oportunidades />} />
        <Route path="relatorios" element={<Relatorios />} />
        <Route path="conta" element={<MinhaConta />} />
        {perfil.papel === 'admin' && <Route path="configuracao" element={<Configuracao />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
