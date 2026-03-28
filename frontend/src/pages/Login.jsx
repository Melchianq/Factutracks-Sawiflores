import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flower2, Eye, EyeOff } from 'lucide-react'
import useAuthStore from '../store/auth'
import SuscripcionVencida from './SuscripcionVencida'

export default function Login() {
  const { login, loading, error, suscError, clearError } = useAuthStore()
  const navigate = useNavigate()
  const [form,     setForm]     = useState({ email: '', password: '' })
  const [showPass, setShowPass] = useState(false)

  // Si hay error de suscripción, mostrar pantalla dedicada
  if (suscError) {
    const estado = suscError.estado || 'vencida'
    return (
      <SuscripcionVencida
        estado={estado}
        vencio={suscError.vencio}
      />
    )
  }

  const handleSubmit = async e => {
    e.preventDefault()
    const ok = await login(form.email, form.password)
    if (ok) navigate('/')
  }

  const set = field => e => {
    clearError()
    setForm(f => ({ ...f, [field]: e.target.value }))
  }

  return (
    <div className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 40%, #f0fdf4 100%)' }}>

      {/* Panel izquierdo — branding (solo desktop) */}
      <div className="hidden lg:flex flex-1 items-center justify-center p-16">
        <div className="text-center">
          <div className="inline-flex w-28 h-28 rounded-3xl items-center justify-center mb-6 shadow-xl"
            style={{ background: 'linear-gradient(135deg, #f87171 0%, #f43f5e 100%)' }}>
            <Flower2 size={56} className="text-white" />
          </div>
          <h1 className="font-display font-bold text-forest-900 text-4xl mb-2">Florícola</h1>
          <p className="text-forest-700 text-lg font-body">Sistema de Gestión Multi-Finca</p>
          <div className="mt-12 space-y-4 text-left max-w-xs mx-auto">
            {[
              ['🌹', 'Control de producción y cosechas'],
              ['📦', 'Inventario de bunches con código de barras'],
              ['🛒', 'Ventas multi-canal y picking'],
              ['📊', 'Reportes y KPIs en tiempo real'],
            ].map(([icon, text]) => (
              <div key={text} className="flex items-center gap-3">
                <span className="text-xl">{icon}</span>
                <span className="text-sm text-forest-800 font-body">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Panel derecho — formulario */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">

          {/* Logo móvil */}
          <div className="lg:hidden text-center mb-8">
            <div className="inline-flex w-16 h-16 rounded-2xl items-center justify-center mb-3 shadow-lg"
              style={{ background: 'linear-gradient(135deg, #f87171 0%, #f43f5e 100%)' }}>
              <Flower2 size={28} className="text-white" />
            </div>
            <h1 className="font-display font-bold text-forest-900 text-2xl">Florícola</h1>
            <p className="text-forest-700 text-sm font-body">Sistema de Gestión Multi-Finca</p>
          </div>

          {/* Card del formulario */}
          <div className="bg-white rounded-3xl shadow-2xl px-8 py-10"
            style={{ boxShadow: '0 20px 60px -10px rgba(0,0,0,0.12)' }}>

            <div className="mb-8">
              <h2 className="font-display font-bold text-2xl text-gray-900">Bienvenido</h2>
              <p className="text-gray-500 text-sm font-body mt-1">Inicia sesión para continuar</p>
            </div>

            {/* Error de credenciales */}
            {error && (
              <div className="mb-5 flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-sm font-body">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email */}
              <div>
                <label className="block text-sm font-display font-semibold text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="tu@email.com"
                  required
                  autoComplete="email"
                  className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 text-sm font-body bg-gray-50
                    focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent focus:bg-white
                    hover:border-gray-300 transition-all placeholder-gray-400"
                />
              </div>

              {/* Contraseña */}
              <div>
                <label className="block text-sm font-display font-semibold text-gray-700 mb-2">Contraseña</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    className="w-full px-4 py-3.5 pr-12 rounded-2xl border border-gray-200 text-sm font-body bg-gray-50
                      focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent focus:bg-white
                      hover:border-gray-300 transition-all placeholder-gray-400"
                  />
                  <button type="button" onClick={() => setShowPass(s => !s)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Botón */}
              <button type="submit" disabled={loading}
                className="w-full py-4 rounded-2xl font-display font-bold text-white text-base transition-all duration-200 mt-2
                  disabled:opacity-60 disabled:cursor-not-allowed"
                style={{
                  background: loading ? '#6b7280' : 'linear-gradient(135deg, #2d855a 0%, #1a5539 100%)',
                  boxShadow:  loading ? 'none' : '0 4px 20px -4px rgba(45,133,90,0.5)',
                }}>
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Ingresando...
                  </span>
                ) : 'Iniciar Sesión'}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-gray-400 font-body mt-6">
            ¿No tienes cuenta?{' '}
            <a href="/registro" className="text-forest-600 font-semibold hover:text-forest-800 transition-colors">
              Regístrate gratis
            </a>
          </p>
          <p className="text-center text-xs text-gray-400 font-body mt-2">
            © {new Date().getFullYear()} Florícola — Todos los derechos reservados
          </p>
        </div>
      </div>
    </div>
  )
}
