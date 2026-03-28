import { useEffect, useState } from 'react'
import { User, Lock, Eye, EyeOff, Save, Shield, Clock, Building2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import api from '../api/client'
import useAuthStore from '../store/auth'
import { Button, Card, CardHeader, CardBody, Input, Badge } from '../components/ui'

const ROLES = {
  superadmin:  { label: 'Super Admin',  color: 'purple' },
  admin_finca: { label: 'Admin Finca',  color: 'blue'   },
  supervisor:  { label: 'Supervisor',   color: 'green'  },
  vendedor:    { label: 'Vendedor',     color: 'amber'  },
  operario:    { label: 'Operario',     color: 'default'},
}

export default function Perfil() {
  const { user: me, login } = useAuthStore()
  const [perfil,      setPerfil]      = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [savingDatos, setSavingDatos] = useState(false)
  const [savingPass,  setSavingPass]  = useState(false)

  // Formulario datos personales
  const [formDatos, setFormDatos] = useState({
    nombre: '', apellido: '', telefono: '',
  })

  // Formulario contraseña
  const [formPass, setFormPass] = useState({
    passwordActual: '', passwordNuevo: '', passwordConfirm: '',
  })
  const [showActual,   setShowActual]   = useState(false)
  const [showNuevo,    setShowNuevo]    = useState(false)
  const [showConfirm,  setShowConfirm]  = useState(false)

  // Fuerza de contraseña
  const fuerzaPassword = (pass) => {
    if (!pass) return { nivel: 0, label: '', color: '' }
    let score = 0
    if (pass.length >= 8)   score++
    if (pass.length >= 12)  score++
    if (/[A-Z]/.test(pass)) score++
    if (/[0-9]/.test(pass)) score++
    if (/[^A-Za-z0-9]/.test(pass)) score++
    if (score <= 1) return { nivel: 1, label: 'Muy débil', color: 'bg-red-500' }
    if (score === 2) return { nivel: 2, label: 'Débil',     color: 'bg-orange-500' }
    if (score === 3) return { nivel: 3, label: 'Regular',   color: 'bg-amber-500' }
    if (score === 4) return { nivel: 4, label: 'Fuerte',    color: 'bg-forest-400' }
    return { nivel: 5, label: 'Muy fuerte', color: 'bg-forest-600' }
  }

  const fuerza = fuerzaPassword(formPass.passwordNuevo)

  useEffect(() => {
    setLoading(true)
    api.get('/auth/perfil').then(r => {
      setPerfil(r.data)
      setFormDatos({
        nombre:   r.data.nombre   || '',
        apellido: r.data.apellido || '',
        telefono: r.data.telefono || '',
      })
    }).catch(() => toast.error('Error cargando perfil'))
    .finally(() => setLoading(false))
  }, [])

  // ── Guardar datos personales ──────────────────────────
  const handleDatos = async e => {
    e.preventDefault()
    setSavingDatos(true)
    try {
      await api.put(`/usuarios/${me.id}`, {
        ...formDatos,
        rol:    perfil.rol,
        activo: 1,
      })
      toast.success('Datos actualizados correctamente')
      // Actualizar nombre en la store local
      const stored = JSON.parse(localStorage.getItem('user') || '{}')
      stored.nombre   = formDatos.nombre
      stored.apellido = formDatos.apellido
      localStorage.setItem('user', JSON.stringify(stored))
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al guardar')
    } finally { setSavingDatos(false) }
  }

  // ── Cambiar contraseña ────────────────────────────────
  const handlePassword = async e => {
    e.preventDefault()
    if (formPass.passwordNuevo !== formPass.passwordConfirm) {
      toast.error('Las contraseñas nuevas no coinciden')
      return
    }
    if (formPass.passwordNuevo.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres')
      return
    }
    setSavingPass(true)
    try {
      await api.put('/auth/password', {
        passwordActual: formPass.passwordActual,
        passwordNuevo:  formPass.passwordNuevo,
      })
      toast.success('Contraseña actualizada correctamente')
      setFormPass({ passwordActual: '', passwordNuevo: '', passwordConfirm: '' })
    } catch (err) {
      toast.error(err.response?.data?.message || 'Contraseña actual incorrecta')
    } finally { setSavingPass(false) }
  }

  const setD = f => e => setFormDatos(d => ({ ...d, [f]: e.target.value }))
  const setP = f => e => setFormPass(p => ({ ...p, [f]: e.target.value }))

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-3 border-forest-200 border-t-forest-600 rounded-full animate-spin" style={{ borderWidth: 3 }} />
      </div>
    )
  }

  return (
    <div className="space-y-6 fade-in max-w-4xl">
      {/* Header con avatar */}
      <Card>
        <CardBody>
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            {/* Avatar grande */}
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-forest-400 to-forest-700 flex items-center justify-center shadow-lg">
                <span className="text-white text-2xl font-display font-bold">
                  {perfil?.nombre?.charAt(0)}{perfil?.apellido?.charAt(0)}
                </span>
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-forest-500 border-2 border-white flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
            </div>

            {/* Info básica */}
            <div className="flex-1 text-center sm:text-left">
              <h1 className="font-display font-bold text-2xl text-earth-900">
                {perfil?.nombre} {perfil?.apellido}
              </h1>
              <p className="text-earth-500 font-body text-sm mt-0.5">{perfil?.email}</p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2">
                <Badge variant={ROLES[perfil?.rol]?.color || 'default'}>
                  {ROLES[perfil?.rol]?.label || perfil?.rol}
                </Badge>
                <span className="text-xs text-earth-500 font-body">
                  {perfil?.empresa} · {perfil?.pais}
                </span>
              </div>
            </div>

            {/* Stats rápidas */}
            <div className="flex gap-4 sm:gap-6 shrink-0">
              <div className="text-center">
                <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide">Fincas</p>
                <p className="text-2xl font-display font-bold text-earth-900 mt-0.5">
                  {perfil?.fincas?.length || 0}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide">Acceso</p>
                <p className="text-sm font-display font-bold text-earth-700 mt-1">
                  {perfil?.ultimo_login
                    ? format(new Date(perfil.ultimo_login), 'dd MMM', { locale: es })
                    : '—'}
                </p>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Datos personales ── */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <User size={16} className="text-forest-600" /> Datos personales
            </h3>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleDatos} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Nombre *"
                  value={formDatos.nombre}
                  onChange={setD('nombre')}
                  required
                />
                <Input
                  label="Apellido *"
                  value={formDatos.apellido}
                  onChange={setD('apellido')}
                  required
                />
              </div>

              {/* Email (solo lectura) */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Correo electrónico
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-earth-100 bg-earth-50 text-sm text-earth-500">
                  {perfil?.email}
                  <span className="ml-auto text-xs bg-earth-200 text-earth-600 px-2 py-0.5 rounded-full font-display font-medium">
                    No editable
                  </span>
                </div>
              </div>

              <Input
                label="Teléfono"
                value={formDatos.telefono}
                onChange={setD('telefono')}
                placeholder="+593 99 999 9999"
              />

              {/* Rol (solo lectura) */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Rol en el sistema
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-earth-100 bg-earth-50">
                  <Shield size={14} className="text-earth-400" />
                  <span className="text-sm text-earth-600">{ROLES[perfil?.rol]?.label || perfil?.rol}</span>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                icon={Save}
                loading={savingDatos}
                className="w-full justify-center"
              >
                Guardar datos
              </Button>
            </form>
          </CardBody>
        </Card>

        {/* ── Cambiar contraseña ── */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <Lock size={16} className="text-forest-600" /> Cambiar contraseña
            </h3>
          </CardHeader>
          <CardBody>
            <form onSubmit={handlePassword} className="space-y-4">
              {/* Contraseña actual */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Contraseña actual *
                </label>
                <div className="relative">
                  <input
                    type={showActual ? 'text' : 'password'}
                    value={formPass.passwordActual}
                    onChange={setP('passwordActual')}
                    required
                    placeholder="Tu contraseña actual"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-earth-200 text-sm font-body bg-white
                      focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent
                      hover:border-earth-300 transition-all"
                  />
                  <button type="button" onClick={() => setShowActual(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600">
                    {showActual ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Nueva contraseña */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Nueva contraseña *
                </label>
                <div className="relative">
                  <input
                    type={showNuevo ? 'text' : 'password'}
                    value={formPass.passwordNuevo}
                    onChange={setP('passwordNuevo')}
                    required
                    minLength={8}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-earth-200 text-sm font-body bg-white
                      focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent
                      hover:border-earth-300 transition-all"
                  />
                  <button type="button" onClick={() => setShowNuevo(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600">
                    {showNuevo ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {/* Barra de fuerza */}
                {formPass.passwordNuevo && (
                  <div className="mt-2 space-y-1">
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map(n => (
                        <div key={n} className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                          n <= fuerza.nivel ? fuerza.color : 'bg-earth-200'
                        }`} />
                      ))}
                    </div>
                    <p className={`text-xs font-display font-semibold ${
                      fuerza.nivel <= 2 ? 'text-red-500' :
                      fuerza.nivel === 3 ? 'text-amber-500' : 'text-forest-600'
                    }`}>
                      {fuerza.label}
                    </p>
                  </div>
                )}
              </div>

              {/* Confirmar contraseña */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Confirmar nueva contraseña *
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={formPass.passwordConfirm}
                    onChange={setP('passwordConfirm')}
                    required
                    placeholder="Repite la nueva contraseña"
                    className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border text-sm font-body bg-white
                      focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent
                      hover:border-earth-300 transition-all ${
                      formPass.passwordConfirm && formPass.passwordNuevo !== formPass.passwordConfirm
                        ? 'border-red-400 bg-red-50'
                        : formPass.passwordConfirm && formPass.passwordNuevo === formPass.passwordConfirm
                        ? 'border-forest-400 bg-forest-50'
                        : 'border-earth-200'
                    }`}
                  />
                  <button type="button" onClick={() => setShowConfirm(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600">
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {formPass.passwordConfirm && formPass.passwordNuevo !== formPass.passwordConfirm && (
                  <p className="text-xs text-red-500 mt-1 font-display font-medium">Las contraseñas no coinciden</p>
                )}
                {formPass.passwordConfirm && formPass.passwordNuevo === formPass.passwordConfirm && (
                  <p className="text-xs text-forest-600 mt-1 font-display font-medium">✓ Las contraseñas coinciden</p>
                )}
              </div>

              {/* Tips */}
              <div className="p-3 rounded-xl bg-earth-50 border border-earth-200 text-xs text-earth-600 space-y-1 font-body">
                <p className="font-display font-semibold text-earth-700 mb-1">Requisitos:</p>
                {[
                  [formPass.passwordNuevo.length >= 8,          'Mínimo 8 caracteres'],
                  [/[A-Z]/.test(formPass.passwordNuevo),        'Al menos una mayúscula'],
                  [/[0-9]/.test(formPass.passwordNuevo),        'Al menos un número'],
                  [/[^A-Za-z0-9]/.test(formPass.passwordNuevo),'Al menos un símbolo (!@#$...)'],
                ].map(([ok, texto]) => (
                  <div key={texto} className={`flex items-center gap-1.5 ${ok ? 'text-forest-600' : 'text-earth-500'}`}>
                    <span>{ok ? '✓' : '○'}</span> {texto}
                  </div>
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                icon={Lock}
                loading={savingPass}
                className="w-full justify-center"
                disabled={
                  !formPass.passwordActual ||
                  !formPass.passwordNuevo  ||
                  formPass.passwordNuevo !== formPass.passwordConfirm
                }
              >
                Cambiar contraseña
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>

      {/* ── Fincas asignadas ── */}
      {perfil?.fincas?.length > 0 && (
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <Building2 size={16} className="text-forest-600" /> Fincas asignadas
            </h3>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {perfil.fincas.map(f => (
                <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-forest-50 border border-forest-200">
                  <div className="w-9 h-9 rounded-lg bg-forest-100 flex items-center justify-center shrink-0">
                    <span className="text-xs font-display font-bold text-forest-700">{f.codigo}</span>
                  </div>
                  <div>
                    <p className="font-display font-semibold text-earth-900 text-sm">{f.nombre}</p>
                    <p className="text-xs text-earth-500">{f.pais}</p>
                  </div>
                </div>
              ))}
            </div>
            {perfil.rol === 'superadmin' && (
              <p className="text-xs text-earth-400 mt-3 text-center font-body italic">
                Como Super Admin tienes acceso a todas las fincas del sistema
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {/* ── Actividad reciente ── */}
      <Card>
        <CardHeader>
          <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
            <Clock size={16} className="text-forest-600" /> Información de sesión
          </h3>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-earth-50 border border-earth-200">
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide mb-1">Último acceso</p>
              <p className="font-display font-semibold text-earth-900">
                {perfil?.ultimo_login
                  ? format(new Date(perfil.ultimo_login), "dd 'de' MMMM yyyy", { locale: es })
                  : 'Primera sesión'}
              </p>
              {perfil?.ultimo_login && (
                <p className="text-xs text-earth-500 mt-0.5">
                  {format(new Date(perfil.ultimo_login), 'HH:mm', { locale: es })}
                </p>
              )}
            </div>
            <div className="p-4 rounded-xl bg-earth-50 border border-earth-200">
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide mb-1">Empresa</p>
              <p className="font-display font-semibold text-earth-900">{perfil?.empresa}</p>
              <p className="text-xs text-earth-500 mt-0.5">{perfil?.pais}</p>
            </div>
            <div className="p-4 rounded-xl bg-earth-50 border border-earth-200">
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide mb-1">Rol</p>
              <Badge variant={ROLES[perfil?.rol]?.color || 'default'}>
                {ROLES[perfil?.rol]?.label || perfil?.rol}
              </Badge>
              <p className="text-xs text-earth-500 mt-1.5">Acceso a {perfil?.fincas?.length || 0} finca(s)</p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
