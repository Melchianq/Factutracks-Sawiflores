import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Flower2, Package, ShoppingCart,
  BarChart3, Building2, LogOut, ChevronDown,
  Leaf, Settings, Users, Tag, UserCircle, Download, CreditCard
} from 'lucide-react'
import useAuthStore from '../store/auth'
import { useState, useEffect } from 'react'
import { SetupWidgetSidebar } from '../pages/Configuracion'
import api from '../api/client'

const nav = [
  { to: '/app',                  icon: LayoutDashboard, label: 'Dashboard',  end: true },
  {
    label: 'Producción', icon: Leaf,
    children: [
      { to: '/app/produccion/pinches',    label: 'Pinches',    end: true },
      { to: '/app/produccion/cosechas',   label: 'Cosechas',   end: true },
      { to: '/app/produccion/proyeccion', label: 'Proyección', end: true },
    ]
  },
  {
    label: 'Inventario', icon: Package,
    children: [
      { to: '/app/bunches',            label: 'Bunches',            end: true },
      { to: '/app/bunches/inventario', label: 'Inventario físico',  end: true },
      { to: '/app/bunches/etiquetas',  label: 'Imprimir etiquetas', end: true },
    ]
  },
  {
    label: 'Ventas', icon: ShoppingCart,
    children: [
      { to: '/app/ventas/ordenes',  label: 'Órdenes',         end: true },
      { to: '/app/ventas/picking',  label: 'Picking',          end: true },
      { to: '/app/despacho',        label: 'Cajas y despacho', end: true },
      { to: '/app/ventas/clientes', label: 'Clientes',         end: true },
    ]
  },
  { to: '/app/reportes',         icon: BarChart3, label: 'Reportes', end: true },
  { to: '/app/reportes/exportar',icon: Download,  label: 'Exportar', end: true },

  { separator: true, label: 'Administración' },

  { to: '/app/catalogo',      icon: Tag,       label: 'Catálogo',      end: true },
  { to: '/app/fincas',        icon: Building2, label: 'Fincas',        end: true },
  { to: '/app/usuarios',      icon: Users,     label: 'Usuarios',      end: true },
  { to: '/app/configuracion', icon: Settings,  label: 'Configuración', end: true },
]

function NavGroup({ item }) {
  const [open, setOpen] = useState(false)
  const Icon = item.icon
  return (
    <div>
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-forest-100 hover:bg-forest-700/50 transition-all duration-150 group">
        <Icon size={18} className="text-forest-300 group-hover:text-white transition-colors shrink-0" />
        <span className="flex-1 text-left text-sm font-display font-medium">{item.label}</span>
        <ChevronDown size={14} className={`text-forest-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="ml-4 mt-1 pl-3 border-l border-forest-700 space-y-0.5">
          {item.children.map(child => (
            <NavLink key={child.to} to={child.to} end={child.end}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-lg text-sm font-body transition-all duration-150
                 ${isActive ? 'bg-forest-500 text-white font-medium' : 'text-forest-300 hover:bg-forest-700/50 hover:text-white'}`
              }>
              {child.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Badge de suscripción para clientes ───────────────────
function SuscripcionBadge() {
  const [info, setInfo] = useState(null)

  useEffect(() => {
    api.get('/suscripcion/mi').then(r => setInfo(r.data)).catch(() => {})
  }, [])

  if (!info) return null

  const dias = info.dias_restantes
  const estado = info.suscripcion_estado

  // Solo mostrar si vence pronto o está vencida
  if (!['vencida', 'suspendida', 'trial', 'activa'].includes(estado)) return null
  if (estado === 'activa' && dias > 10) return null

  const esProblema = ['vencida', 'suspendida'].includes(estado)
  const esAviso    = estado === 'activa' && dias <= 10
  const esTrial    = estado === 'trial'

  return (
    <div className={`mx-1 mb-2 px-3 py-2 rounded-xl border text-xs font-body
      ${esProblema
        ? 'bg-red-500/10 border-red-500/30 text-red-300'
        : esTrial
        ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
      }`}>
      <div className="flex items-center gap-1.5">
        <CreditCard size={11} className="shrink-0" />
        <span className="font-display font-semibold">
          {esProblema
            ? estado === 'vencida' ? '⛔ Suscripción vencida' : '⚠ Cuenta suspendida'
            : esTrial
            ? `Trial: ${dias}d restantes`
            : `Vence en ${dias} días`
          }
        </span>
      </div>
      {esProblema && (
        <p className="mt-0.5 text-[10px] opacity-70">Contacta a soporte para renovar</p>
      )}
    </div>
  )
}

export default function Sidebar({ mobile, onClose }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <aside className={`flex flex-col h-full w-64 bg-forest-900 ${mobile ? '' : 'fixed left-0 top-0 bottom-0'}`}>

      {/* Logo */}
      <div className="px-5 py-5 border-b border-forest-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-bloom-400 to-bloom-600 flex items-center justify-center">
            <Flower2 size={20} className="text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-white text-base leading-tight">Florícola</h1>
            <p className="text-forest-400 text-xs font-body">Sistema de Gestión</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
        {nav.map((item, i) => {
          if (item.separator) return (
            <div key={i} className="pt-3 pb-1">
              <div className="flex items-center gap-2 px-2">
                <div className="flex-1 h-px bg-forest-800" />
                <span className="text-[10px] font-display font-bold text-forest-500 uppercase tracking-widest">
                  {item.label}
                </span>
                <div className="flex-1 h-px bg-forest-800" />
              </div>
            </div>
          )

          if (item.children) return <NavGroup key={i} item={item} />

          return (
            <NavLink key={item.to} to={item.to} end={item.end}
              onClick={mobile ? onClose : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-display font-medium transition-all duration-150
                 ${isActive ? 'bg-forest-600 text-white shadow-sm' : 'text-forest-100 hover:bg-forest-700/50 hover:text-white'}`
              }>
              {({ isActive }) => (
                <>
                  <item.icon size={18} className={isActive ? 'text-white' : 'text-forest-300'} />
                  {item.label}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom section */}
      <div className="px-3 pt-2 pb-3 border-t border-forest-800 space-y-1">

        {/* Badge suscripción */}
        <SuscripcionBadge />

        {/* Widget setup */}
        <SetupWidgetSidebar />

        {/* Perfil */}
        <NavLink to="/app/perfil"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all
             ${isActive ? 'bg-forest-700' : 'hover:bg-forest-700/50'}`
          }>
          <div className="w-8 h-8 rounded-lg bg-bloom-500 flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-display font-bold">
              {user?.nombre?.charAt(0)}{user?.apellido?.charAt(0)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-display font-semibold text-white truncate">{user?.nombre} {user?.apellido}</p>
            <p className="text-xs text-forest-400 capitalize truncate">{user?.rol?.replace('_', ' ')}</p>
          </div>
          <UserCircle size={14} className="text-forest-400 shrink-0" />
        </NavLink>

        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-forest-300 hover:bg-forest-700/50 hover:text-white transition-all text-sm font-body">
          <LogOut size={16} />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
