import { NavLink, Outlet } from 'react-router-dom'
import { BarChart3, Briefcase, Home, Settings, Target, User } from 'lucide-react'
import { useSessao } from '../lib/sessao'
import Logo from '../ui/Logo'
import MenuPerfil from '../ui/MenuPerfil'
import BotaoTema from '../ui/BotaoTema'

export default function Layout() {
  const { perfil, revendaNome } = useSessao()
  const admin = perfil?.papel === 'admin'
  const menu = [
    { para: '/', rotulo: 'Hoje', icone: Home },
    { para: '/carteira', rotulo: 'Carteira', icone: Briefcase },
    { para: '/oportunidades', rotulo: 'Oportunidades', icone: Target },
    { para: '/relatorios', rotulo: 'Relatórios', icone: BarChart3 },
    admin ? { para: '/configuracao', rotulo: 'Configurações', icone: Settings } : { para: '/conta', rotulo: 'Conta', icone: User },
  ]

  return (
    <div className="min-h-screen md:pl-60">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-divisor bg-fundo2 md:flex">
        <div className="flex items-start justify-between gap-2 py-5 pl-4 pr-2"><Logo subtitulo={revendaNome} /><BotaoTema /></div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2" aria-label="Navegação lateral">
          {menu.map(({ para, rotulo, icone: Icone }) => (
            <NavLink key={para} to={para} end={para === '/'}
              className={({ isActive }) => `flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors ${
                isActive ? 'bg-elevada font-medium text-texto' : 'text-suave hover:bg-elevada/60 hover:text-texto'}`}>
              {({ isActive }) => <><Icone size={16} className={isActive ? 'text-texto' : 'text-fraco'} /> {rotulo}</>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-divisor p-2"><MenuPerfil /></div>
      </aside>

      {/* Barra superior (celular) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-divisor bg-fundo/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center gap-1"><BotaoTema /><MenuPerfil compacto /></div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">
        <Outlet />
      </main>

      {/* Navegação inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-divisor bg-fundo2/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navegação inferior">
        {menu.map(({ para, rotulo, icone: Icone }) => (
          <NavLink key={para} to={para} end={para === '/'}
            className={({ isActive }) => `relative flex h-16 flex-col items-center justify-center gap-1 text-[10px] transition-colors ${isActive ? 'text-texto' : 'text-fraco'}`}>
            {({ isActive }) => <>
              {isActive && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-marca" />}
              <Icone size={20} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className={isActive ? 'font-medium' : ''}>{rotulo}</span>
            </>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
