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
    return <div className="grid h-screen place-items-center"><span className="h-5 w-5 animate-spin rounded-full border-2 border-borda border-t-texto" aria-label="Carregando" /></div>
  }
  if (!sessao) return <Login />
  if (!perfil) {
    return (
      <div className="grid h-screen place-items-center p-6 text-center">
        <div className="painel max-w-sm p-6">
          <p className="font-medium">Seu usuário ainda não está vinculado a uma revenda.</p>
          <p className="mt-1 text-sm text-suave">Peça ao administrador da sua revenda para liberar o acesso.</p>
          <button className="btn-secundario mt-4" onClick={sair}>Sair</button>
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
