import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { Menu } from 'lucide-react'
import Sidebar from './Sidebar'
import useAuthStore from '../store/auth'
import NotificacionesBell from './NotificacionesBell'

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuthStore()

  return (
    <div className="min-h-screen bg-earth-50">
      {/* Sidebar desktop */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Sidebar móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-earth-900/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 h-full">
            <Sidebar mobile onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Contenido principal */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-earth-100 px-4 lg:px-8 h-14 flex items-center justify-between shadow-sm">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-earth-100 transition-colors text-earth-600"
          >
            <Menu size={20} />
          </button>

          <div className="hidden lg:block" />

          <div className="flex items-center gap-3">
            {user?.fincas?.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest-50 text-forest-700 text-xs font-display font-semibold border border-forest-200">
                <span className="w-1.5 h-1.5 rounded-full bg-forest-500 animate-pulse" />
                {user.empresa}
              </span>
            )}
            <NotificacionesBell />
          </div>
        </header>

        {/* Página */}
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
