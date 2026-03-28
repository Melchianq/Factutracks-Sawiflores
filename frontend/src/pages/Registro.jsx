import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Flower2, Eye, EyeOff, CheckCircle, Building2, KeyRound, User } from 'lucide-react'
import api from '../api/client'

const PAISES = ['Ecuador','Colombia','Perú','México','Estados Unidos','Costa Rica','Guatemala','Otro']

// ── Indicador de fuerza de contraseña ────────────────────
function FuerzaPassword({ password }) {
  if (!password) return null
  let score = 0
  if (password.length >= 8)        score++
  if (password.length >= 12)       score++
  if (/[A-Z]/.test(password))      score++
  if (/[0-9]/.test(password))      score++
  if (/[^A-Za-z0-9]/.test(password)) score++

  const niveles = [
    { min: 0, label: '',           color: '' },
    { min: 1, label: 'Muy débil',  color: 'bg-red-500' },
    { min: 2, label: 'Débil',      color: 'bg-orange-500' },
    { min: 3, label: 'Regular',    color: 'bg-amber-500' },
    { min: 4, label: 'Fuerte',     color: 'bg-forest-400' },
    { min: 5, label: 'Muy fuerte', color: 'bg-forest-600' },
  ]
  const nivel = niveles[score] || niveles[0]

  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1,2,3,4,5].map(n => (
          <div key={n} className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
            n <= score ? nivel.color : 'bg-gray-200'
          }`} />
        ))}
      </div>
      {nivel.label && (
        <p className={`text-xs font-display font-semibold ${
          score <= 2 ? 'text-red-500' : score === 3 ? 'text-amber-500' : 'text-forest-600'
        }`}>{nivel.label}</p>
      )}
    </div>
  )
}

// ── Campo reutilizable ────────────────────────────────────
function Field({ label, type = 'text', placeholder, value, onChange, helper }) {
  return (
    <div>
      <label className="block text-sm font-display font-semibold text-gray-700 mb-1.5">{label}</label>
      <input type={type} value={value} onChange={onChange} placeholder={placeholder}
        className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm font-body bg-gray-50
          focus:outline-none focus:ring-2 focus:ring-forest-500 focus:bg-white
          hover:border-gray-300 transition-all placeholder-gray-400" />
      {helper && <p className="text-xs text-gray-400 mt-1 font-body">{helper}</p>}
    </div>
  )
}

// ── Pasos del wizard ──────────────────────────────────────
const STEPS = [
  { icon: Building2, label: 'Tu empresa'  },
  { icon: KeyRound,  label: 'Acceso'      },
  { icon: User,      label: 'Tus datos'   },
]

export default function Registro() {
  const navigate = useNavigate()
  const [step,    setStep]    = useState(1)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [showP1,  setShowP1]  = useState(false)
  const [showP2,  setShowP2]  = useState(false)

  const [form, setForm] = useState({
    // Step 1 — empresa
    empresa_nombre: '',
    pais:           'Ecuador',
    ciudad:         '',
    email_empresa:  '',
    telefono:       '',
    // Step 2 — credenciales de acceso
    email:          '',
    password:       '',
    password_confirm: '',
    // Step 3 — datos personales del admin
    nombre:         '',
    apellido:       '',
  })

  const set = field => e => {
    setError(null)
    setForm(f => ({ ...f, [field]: e.target.value }))
  }

  // ── Validaciones por step ─────────────────────────────
  const validar = {
    1: () => {
      if (!form.empresa_nombre.trim()) return 'El nombre de tu empresa es requerido'
      if (!form.pais)                  return 'Selecciona un país'
      if (!form.email_empresa.trim())  return 'El email de contacto de la empresa es requerido'
      return null
    },
    2: () => {
      if (!form.email.trim())           return 'El email de acceso es requerido'
      if (!/\S+@\S+\.\S+/.test(form.email)) return 'Ingresa un email válido'
      if (form.password.length < 8)     return 'La contraseña debe tener al menos 8 caracteres'
      if (form.password !== form.password_confirm) return 'Las contraseñas no coinciden'
      return null
    },
    3: () => {
      if (!form.nombre.trim())   return 'Tu nombre es requerido'
      if (!form.apellido.trim()) return 'Tu apellido es requerido'
      return null
    },
  }

  const siguiente = () => {
    const err = validar[step]?.()
    if (err) { setError(err); return }
    setStep(s => s + 1)
  }

  const atras = () => { setError(null); setStep(s => s - 1) }

  // ── Enviar formulario ─────────────────────────────────
  const handleSubmit = async e => {
    e.preventDefault()
    const err = validar[3]?.()
    if (err) { setError(err); return }

    setLoading(true)
    setError(null)
    try {
      await api.post('/auth/registro', form)
      setStep(4) // pantalla de éxito
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrar. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  // ── Pantalla de éxito ─────────────────────────────────
  if (step === 4) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4"
        style={{ background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 40%, #f0fdf4 100%)' }}>
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl px-8 py-10 text-center"
          style={{ boxShadow: '0 20px 60px -10px rgba(0,0,0,0.12)' }}>
          <div className="w-16 h-16 rounded-2xl bg-forest-50 border-2 border-forest-200 flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={34} className="text-forest-500" />
          </div>
          <h2 className="font-display font-bold text-2xl text-gray-900 mb-2">¡Registro exitoso!</h2>
          <p className="text-gray-600 font-body text-sm leading-relaxed mb-1">
            <strong className="text-gray-800">{form.empresa_nombre}</strong> fue registrada correctamente.
          </p>
          <p className="text-gray-500 font-body text-sm mb-5">
            Tienes <span className="font-display font-bold text-forest-700">30 días de prueba</span> para explorar el sistema.
          </p>

          {/* Resumen de credenciales */}
          <div className="p-4 rounded-2xl bg-forest-50 border border-forest-200 text-left mb-5">
            <p className="text-xs font-display font-bold text-forest-700 mb-2 flex items-center gap-1.5">
              <KeyRound size={12} /> Tus credenciales de acceso
            </p>
            <div className="space-y-1 text-sm font-body">
              <div className="flex justify-between">
                <span className="text-gray-500">Email:</span>
                <span className="font-display font-semibold text-gray-800">{form.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Contraseña:</span>
                <span className="font-display font-semibold text-gray-800">{'•'.repeat(form.password.length)}</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-left mb-6">
            <p className="text-xs font-display font-bold text-amber-700 mb-0.5">⏳ Pendiente de aprobación</p>
            <p className="text-xs text-amber-600 font-body">
              Un administrador activará tu cuenta en breve. Guarda tus credenciales.
            </p>
          </div>

          <button onClick={() => navigate('/login')}
            className="w-full py-3.5 rounded-2xl font-display font-bold text-white text-sm"
            style={{ background: 'linear-gradient(135deg, #2d855a 0%, #1a5539 100%)' }}>
            Ir al inicio de sesión
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 40%, #f0fdf4 100%)' }}>

      {/* Panel izquierdo — solo desktop */}
      <div className="hidden lg:flex flex-1 items-center justify-center p-16">
        <div className="text-center max-w-sm">
          <div className="inline-flex w-24 h-24 rounded-3xl items-center justify-center mb-6 shadow-xl"
            style={{ background: 'linear-gradient(135deg, #f87171 0%, #f43f5e 100%)' }}>
            <Flower2 size={48} className="text-white" />
          </div>
          <h1 className="font-display font-bold text-forest-900 text-4xl mb-2">Florícola</h1>
          <p className="text-forest-700 text-lg font-body mb-8">Sistema de Gestión Multi-Finca</p>
          <div className="space-y-3 text-left">
            {[
              ['🌹', 'Control de producción y cosechas'],
              ['📦', 'Inventario con código de barras'],
              ['🛒', 'Ventas multi-canal y despacho'],
              ['📊', 'Reportes en tiempo real'],
              ['🖨️', 'Etiquetas para impresoras térmicas'],
              ['🔔', 'Alertas automáticas de cosecha'],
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
          <div className="lg:hidden text-center mb-6">
            <div className="inline-flex w-14 h-14 rounded-2xl items-center justify-center mb-2 shadow-lg"
              style={{ background: 'linear-gradient(135deg, #f87171 0%, #f43f5e 100%)' }}>
              <Flower2 size={26} className="text-white" />
            </div>
            <h1 className="font-display font-bold text-forest-900 text-2xl">Florícola</h1>
          </div>

          <div className="bg-white rounded-3xl shadow-2xl px-8 py-8"
            style={{ boxShadow: '0 20px 60px -10px rgba(0,0,0,0.12)' }}>

            {/* Stepper */}
            <div className="flex items-center justify-between mb-7">
              {STEPS.map((s, i) => {
                const num     = i + 1
                const Icon    = s.icon
                const activo  = step === num
                const listo   = step > num
                return (
                  <div key={num} className="flex items-center gap-1 flex-1">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all
                        ${listo  ? 'bg-forest-500' :
                          activo ? 'bg-forest-600 ring-4 ring-forest-100' :
                                   'bg-gray-100'}`}>
                        {listo
                          ? <CheckCircle size={16} className="text-white" />
                          : <Icon size={16} className={activo ? 'text-white' : 'text-gray-400'} />
                        }
                      </div>
                      <span className={`text-[10px] font-display font-bold whitespace-nowrap
                        ${activo ? 'text-forest-700' : listo ? 'text-forest-500' : 'text-gray-400'}`}>
                        {s.label}
                      </span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <div className={`flex-1 h-px mx-2 mb-4 transition-all ${step > num ? 'bg-forest-400' : 'bg-gray-200'}`} />
                    )}
                  </div>
                )
              })}
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-sm font-body">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                {error}
              </div>
            )}

            {/* ══ STEP 1: Datos de la empresa ══ */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display font-bold text-xl text-gray-900">Tu empresa</h2>
                  <p className="text-gray-500 text-sm font-body mt-0.5">Información de tu florícola</p>
                </div>

                <Field label="Nombre de la empresa *"
                  placeholder="Ej: Flores del Valle S.A."
                  value={form.empresa_nombre} onChange={set('empresa_nombre')} />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-display font-semibold text-gray-700 mb-1.5">País *</label>
                    <select value={form.pais} onChange={set('pais')}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-sm font-body bg-gray-50
                        focus:outline-none focus:ring-2 focus:ring-forest-500 focus:bg-white transition-all">
                      {PAISES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <Field label="Ciudad" placeholder="Quito"
                    value={form.ciudad} onChange={set('ciudad')} />
                </div>

                <Field label="Email de la empresa *" type="email"
                  placeholder="info@mifinca.com"
                  helper="Email de contacto de la empresa (no es para el login)"
                  value={form.email_empresa} onChange={set('email_empresa')} />

                <Field label="Teléfono" placeholder="+593 99 999 9999"
                  value={form.telefono} onChange={set('telefono')} />

                <button type="button" onClick={siguiente}
                  className="w-full py-4 rounded-2xl font-display font-bold text-white text-base transition-all mt-1"
                  style={{ background: 'linear-gradient(135deg, #2d855a 0%, #1a5539 100%)', boxShadow: '0 4px 20px -4px rgba(45,133,90,0.5)' }}>
                  Continuar →
                </button>
              </div>
            )}

            {/* ══ STEP 2: Credenciales de acceso ══ */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display font-bold text-xl text-gray-900">Acceso al sistema</h2>
                  <p className="text-gray-500 text-sm font-body mt-0.5">
                    Con estos datos entrarás al sistema
                  </p>
                </div>

                {/* Aviso destacado */}
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-forest-50 border border-forest-200">
                  <KeyRound size={16} className="text-forest-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-forest-700 font-body">
                    <strong className="font-display">Este email y contraseña</strong> son los que usarás cada vez que inicies sesión en Florícola. Guárdalos en un lugar seguro.
                  </p>
                </div>

                <Field label="Email de acceso *" type="email"
                  placeholder="tu@email.com"
                  helper="Este email es tu nombre de usuario para ingresar"
                  value={form.email} onChange={set('email')} />

                <div>
                  <label className="block text-sm font-display font-semibold text-gray-700 mb-1.5">
                    Contraseña *
                  </label>
                  <div className="relative">
                    <input type={showP1 ? 'text' : 'password'}
                      value={form.password} onChange={set('password')}
                      placeholder="Mínimo 8 caracteres"
                      className="w-full px-4 py-3 pr-12 rounded-2xl border border-gray-200 text-sm font-body bg-gray-50
                        focus:outline-none focus:ring-2 focus:ring-forest-500 focus:bg-white transition-all" />
                    <button type="button" onClick={() => setShowP1(s => !s)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showP1 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <FuerzaPassword password={form.password} />
                </div>

                <div>
                  <label className="block text-sm font-display font-semibold text-gray-700 mb-1.5">
                    Confirmar contraseña *
                  </label>
                  <div className="relative">
                    <input type={showP2 ? 'text' : 'password'}
                      value={form.password_confirm} onChange={set('password_confirm')}
                      placeholder="Repite tu contraseña"
                      className={`w-full px-4 py-3 pr-12 rounded-2xl border text-sm font-body bg-gray-50
                        focus:outline-none focus:ring-2 focus:ring-forest-500 focus:bg-white transition-all
                        ${form.password_confirm && form.password !== form.password_confirm
                          ? 'border-red-300 bg-red-50'
                          : form.password_confirm && form.password === form.password_confirm
                          ? 'border-forest-300 bg-forest-50'
                          : 'border-gray-200'}`} />
                    <button type="button" onClick={() => setShowP2(s => !s)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showP2 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {form.password_confirm && form.password !== form.password_confirm && (
                    <p className="text-xs text-red-500 mt-1 font-body">Las contraseñas no coinciden</p>
                  )}
                  {form.password_confirm && form.password === form.password_confirm && form.password && (
                    <p className="text-xs text-forest-600 mt-1 font-body font-display font-semibold">✓ Las contraseñas coinciden</p>
                  )}
                </div>

                <div className="flex gap-2 mt-2">
                  <button type="button" onClick={atras}
                    className="flex-1 py-3.5 rounded-2xl font-display font-semibold text-sm border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all">
                    ← Atrás
                  </button>
                  <button type="button" onClick={siguiente}
                    className="flex-1 py-3.5 rounded-2xl font-display font-bold text-white text-sm transition-all"
                    style={{ background: 'linear-gradient(135deg, #2d855a 0%, #1a5539 100%)' }}>
                    Continuar →
                  </button>
                </div>
              </div>
            )}

            {/* ══ STEP 3: Datos personales ══ */}
            {step === 3 && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display font-bold text-xl text-gray-900">Tus datos</h2>
                  <p className="text-gray-500 text-sm font-body mt-0.5">
                    Datos del administrador principal de la cuenta
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nombre *" placeholder="Juan"
                    value={form.nombre} onChange={set('nombre')} />
                  <Field label="Apellido *" placeholder="Pérez"
                    value={form.apellido} onChange={set('apellido')} />
                </div>

                {/* Resumen de acceso */}
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-1.5">
                  <p className="text-xs font-display font-bold text-gray-600 flex items-center gap-1.5">
                    <KeyRound size={11} /> Resumen de acceso
                  </p>
                  <div className="text-xs font-body text-gray-600 space-y-0.5">
                    <p>🏢 <strong>{form.empresa_nombre}</strong> · {form.pais}</p>
                    <p>📧 <strong>{form.email}</strong></p>
                    <p>🔒 Contraseña: {'•'.repeat(Math.min(form.password.length, 12))}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={atras}
                    className="flex-1 py-3.5 rounded-2xl font-display font-semibold text-sm border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all">
                    ← Atrás
                  </button>
                  <button type="submit" disabled={loading}
                    className="flex-1 py-3.5 rounded-2xl font-display font-bold text-white text-sm transition-all disabled:opacity-60"
                    style={{ background: loading ? '#6b7280' : 'linear-gradient(135deg, #2d855a 0%, #1a5539 100%)' }}>
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Registrando...
                      </span>
                    ) : '✓ Crear mi cuenta'}
                  </button>
                </div>
              </form>
            )}

            <p className="text-center text-xs text-gray-400 font-body mt-5">
              ¿Ya tienes cuenta?{' '}
              <Link to="/login" className="text-forest-600 font-semibold hover:text-forest-800 transition-colors">
                Iniciar sesión
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
