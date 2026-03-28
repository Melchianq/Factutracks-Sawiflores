import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import useAuthStore from './store/auth'
import Layout           from './components/Layout'
import SuperAdminLayout from './components/SuperAdminLayout'
import Login            from './pages/Login'
import Registro         from './pages/Registro'
import Dashboard        from './pages/Dashboard'
import Reportes         from './pages/Reportes'
import ReportesExport   from './pages/ReportesExport'
import Fincas           from './pages/Fincas'
import Catalogo         from './pages/Catalogo'
import Notificaciones   from './pages/Notificaciones'
import Perfil           from './pages/Perfil'
import Configuracion    from './pages/Configuracion'
import Suscripciones    from './pages/Suscripciones'
import Pinches          from './pages/produccion/Pinches'
import { Cosechas }     from './pages/produccion/Cosechas'
import Bunches          from './pages/bunches/Bunches'
import InventarioFisico from './pages/bunches/InventarioFisico'
import Etiquetas        from './pages/bunches/Etiquetas'
import Ordenes          from './pages/ventas/Ordenes'
import Picking          from './pages/ventas/Picking'
import Clientes         from './pages/ventas/Clientes'
import Despacho         from './pages/Despacho'
import Usuarios         from './pages/Usuarios'

// Redirige al login si no está autenticado
function PrivateRoute({ children }) {
  const { user } = useAuthStore()
  return user ? children : <Navigate to="/login" replace />
}

// Redirige según el rol del usuario logueado
function RoleRouter() {
  const { user } = useAuthStore()
  if (!user) return <Navigate to="/login" replace />
  if (user.rol === 'superadmin') return <Navigate to="/admin" replace />
  return <Navigate to="/app" replace />
}

const toastCfg = {
  position: 'top-right',
  toastOptions: {
    style: {
      fontFamily: 'DM Sans, sans-serif',
      fontSize: 14,
      borderRadius: 12,
      border: '1px solid #e5d9c9',
      boxShadow: '0 4px 12px rgb(0 0 0 / 0.08)',
    },
    success: { iconTheme: { primary: '#2d855a', secondary: '#fff' } },
    error:   { iconTheme: { primary: '#f83a58', secondary: '#fff' } },
  },
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster {...toastCfg} />
      <Routes>
        {/* Login y Registro — rutas públicas */}
        <Route path="/login"    element={<Login />} />
        <Route path="/registro" element={<Registro />} />

        {/* Ruta raíz — redirige según rol */}
        <Route path="/" element={<RoleRouter />} />

        {/* ── SUPERADMIN — solo ve Suscripciones ── */}
        <Route path="/admin" element={
          <PrivateRoute><SuperAdminLayout /></PrivateRoute>
        }>
          <Route index element={<Suscripciones />} />
          <Route path="suscripciones" element={<Suscripciones />} />
        </Route>

        {/* ── CLIENTES — sistema completo ── */}
        <Route path="/app" element={
          <PrivateRoute><Layout /></PrivateRoute>
        }>
          <Route index                        element={<Dashboard />} />
          <Route path="produccion/pinches"    element={<Pinches />} />
          <Route path="produccion/cosechas"   element={<Cosechas />} />
          <Route path="produccion/proyeccion" element={<Pinches />} />
          <Route path="bunches"               element={<Bunches />} />
          <Route path="bunches/inventario"    element={<InventarioFisico />} />
          <Route path="bunches/etiquetas"     element={<Etiquetas />} />
          <Route path="ventas/ordenes"        element={<Ordenes />} />
          <Route path="ventas/picking"        element={<Picking />} />
          <Route path="ventas/clientes"       element={<Clientes />} />
          <Route path="despacho"              element={<Despacho />} />
          <Route path="reportes"              element={<Reportes />} />
          <Route path="reportes/exportar"     element={<ReportesExport />} />
          <Route path="catalogo"              element={<Catalogo />} />
          <Route path="notificaciones"        element={<Notificaciones />} />
          <Route path="perfil"                element={<Perfil />} />
          <Route path="fincas"                element={<Fincas />} />
          <Route path="usuarios"              element={<Usuarios />} />
          <Route path="configuracion"         element={<Configuracion />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
