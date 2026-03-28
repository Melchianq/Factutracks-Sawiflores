import { Outlet, useNavigate } from 'react-router-dom'
import { CreditCard, LogOut, Flower2 } from 'lucide-react'
import useAuthStore from '../store/auth'

export default function SuperAdminLayout() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-earth-50">
      {/* Sidebar mínimo */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-forest-900 flex flex-col">

        {/* Logo */}
        <div className="px-5 py-5 border-b border-forest-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-bloom-400 to-bloom-600 flex items-center justify-center">
              <Flower2 size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-white text-base leading-tight">Florícola</h1>
              <p className="text-forest-400 text-xs font-body">Panel de administración</p>
            </div>
          </div>
        </div>

        {/* Nav — solo suscripciones */}
        <nav className="flex-1 px-3 py-4">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-forest-600 text-white shadow-sm">
            <CreditCard size={18} className="text-white" />
            <span className="text-sm font-display font-medium">Suscripciones</span>
          </div>
        </nav>

        {/* Usuario */}
        <div className="px-3 py-4 border-t border-forest-800 space-y-1">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-forest-800/60">
            <div className="w-8 h-8 rounded-lg bg-bloom-500 flex items-center justify-center shrink-0">
              <span className="text-white text-xs font-display font-bold">
                {user?.nombre?.charAt(0)}{user?.apellido?.charAt(0)}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-display font-semibold text-white truncate">
                {user?.nombre} {user?.apellido}
              </p>
              <p className="text-xs text-forest-400">Super Admin</p>
            </div>
          </div>
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-forest-300 hover:bg-forest-700/50 hover:text-white transition-all text-sm font-body">
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido */}
      <div className="ml-64 min-h-screen">
        <main className="p-8 max-w-7xl">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
