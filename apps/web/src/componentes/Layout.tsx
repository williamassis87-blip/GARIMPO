import { Link, NavLink, Outlet } from 'react-router-dom'
import { BarChart3, Briefcase, LogOut, Phone, Settings, Target } from 'lucide-react'
import { useSessao } from '../lib/sessao'
import { SeletorTema } from '../lib/tema'

const itens = [
  { para: '/', rotulo: 'Hoje', icone: Phone },
  { para: '/carteira', rotulo: 'Carteira', icone: Briefcase },
  { para: '/oportunidades', rotulo: 'Oportunidades', icone: Target },
  { para: '/relatorios', rotulo: 'Relatórios', icone: BarChart3 },
]

export default function Layout() {
  const { perfil, revendaNome, sair } = useSessao()
  const menu = perfil?.papel === 'admin'
    ? [...itens, { para: '/configuracao', rotulo: 'Configuração', icone: Settings }]
    : itens

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6">
          <div className="text-lg font-bold tracking-tight">⛏️ Garimpo</div>
          <div className="truncate text-xs text-slate-500">{revendaNome}</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {menu.map(({ para, rotulo, icone: Icone }) => (
            <NavLink key={para} to={para} end={para === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Icone size={16} /> {rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="mb-3"><SeletorTema /></div>
        <div className="border-t border-slate-200 pt-3 text-xs text-slate-500">
          <Link to="/conta" className="block truncate font-medium text-slate-700 hover:underline" title="Minha conta">{perfil?.nome ?? perfil?.email}</Link>
          <div className="mb-2">{perfil?.papel === 'admin' ? 'Administrador' : 'Vendedor'}</div>
          <button onClick={sair} className="flex items-center gap-1 hover:text-slate-900"><LogOut size={14} /> Sair</button>
        </div>
      </aside>

      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <Link to="/conta" className="font-bold">⛏️ Garimpo</Link>
        <div className="flex items-center gap-4">
          <SeletorTema compacto />
          <button onClick={sair} aria-label="Sair" className="text-slate-500"><LogOut size={18} /></button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 md:p-8">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden">
        {menu.map(({ para, rotulo, icone: Icone }) => (
          <NavLink key={para} to={para} end={para === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-slate-900' : 'text-slate-400'}`}>
            <Icone size={18} /> {rotulo}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
