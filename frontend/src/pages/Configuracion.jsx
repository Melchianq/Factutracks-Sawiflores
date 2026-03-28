import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle, Circle, ChevronRight, Building2,
  Layers, AlignLeft, Flower2, DollarSign, Users,
  Leaf, Rocket, AlertTriangle
} from 'lucide-react'
import api from '../api/client'
import useAuthStore from '../store/auth'
import { Card, CardHeader, CardBody, Button, PageLoader } from '../components/ui'

// ── Pasos de configuración ────────────────────────────────
const PASOS = [
  {
    id:          'finca',
    orden:       1,
    titulo:      'Crear tu primera finca',
    descripcion: 'Define la finca principal con su nombre, código y ubicación.',
    icon:        Building2,
    color:       'forest',
    link:        '/fincas',
    link_label:  'Ir a Fincas',
    check:       async () => {
      const { data } = await api.get('/fincas')
      return data.length > 0
    },
  },
  {
    id:          'bloque',
    orden:       2,
    titulo:      'Crear al menos un bloque',
    descripcion: 'Los bloques o invernaderos agrupan las camas de cultivo.',
    icon:        Layers,
    color:       'blue',
    link:        '/fincas',
    link_label:  'Ir a Fincas',
    check:       async (fincas) => {
      if (!fincas?.length) return false
      const { data } = await api.get(`/fincas/${fincas[0].id}/bloques`)
      return data.length > 0
    },
  },
  {
    id:          'cama',
    orden:       3,
    titulo:      'Crear camas de cultivo',
    descripcion: 'Las camas son la unidad mínima donde se registran pinches y cosechas.',
    icon:        AlignLeft,
    color:       'teal',
    link:        '/fincas',
    link_label:  'Ir a Fincas',
    check:       async (fincas) => {
      if (!fincas?.length) return false
      try {
        const { data: bloques } = await api.get(`/fincas/${fincas[0].id}/bloques`)
        if (!bloques.length) return false
        const { data: camas } = await api.get(`/bloques/${bloques[0].id}/camas`)
        return camas.length > 0
      } catch { return false }
    },
  },
  {
    id:          'variedad',
    orden:       4,
    titulo:      'Registrar variedades',
    descripcion: 'Agrega las variedades de flores que produces (Freedom, Vendela, etc.).',
    icon:        Flower2,
    color:       'bloom',
    link:        '/catalogo',
    link_label:  'Ir a Catálogo',
    check:       async () => {
      const { data } = await api.get('/catalogo/variedades')
      return data.length > 0
    },
  },
  {
    id:          'precio',
    orden:       5,
    titulo:      'Definir lista de precios',
    descripcion: 'Establece precios por variedad, grado y longitud para tus ventas.',
    icon:        DollarSign,
    color:       'amber',
    link:        '/catalogo',
    link_label:  'Ir a Catálogo → Precios',
    check:       async () => {
      const { data } = await api.get('/catalogo/precios')
      return data.length > 0
    },
  },
  {
    id:          'usuario',
    orden:       6,
    titulo:      'Crear usuarios del equipo',
    descripcion: 'Agrega supervisores, vendedores y operarios con sus fincas asignadas.',
    icon:        Users,
    color:       'purple',
    link:        '/usuarios',
    link_label:  'Ir a Usuarios',
    check:       async () => {
      const { data } = await api.get('/usuarios')
      return data.length > 1  // más de 1 = hay más usuarios además del admin
    },
  },
  {
    id:          'pinch',
    orden:       7,
    titulo:      'Registrar el primer pinch',
    descripcion: 'Inicia el ciclo productivo registrando el primer pinch en una cama.',
    icon:        Leaf,
    color:       'forest',
    link:        '/produccion/pinches',
    link_label:  'Ir a Producción',
    check:       async () => {
      const { data } = await api.get('/produccion/pinches')
      return data.length > 0
    },
  },
]

const COLOR_MAP = {
  forest: { bg: 'bg-forest-50', icon: 'text-forest-600', border: 'border-forest-200', badge: 'bg-forest-100 text-forest-700' },
  blue:   { bg: 'bg-blue-50',   icon: 'text-blue-600',   border: 'border-blue-200',   badge: 'bg-blue-100 text-blue-700'   },
  teal:   { bg: 'bg-teal-50',   icon: 'text-teal-600',   border: 'border-teal-200',   badge: 'bg-teal-100 text-teal-700'   },
  bloom:  { bg: 'bg-pink-50',   icon: 'text-pink-600',   border: 'border-pink-200',   badge: 'bg-pink-100 text-pink-700'   },
  amber:  { bg: 'bg-amber-50',  icon: 'text-amber-600',  border: 'border-amber-200',  badge: 'bg-amber-100 text-amber-700' },
  purple: { bg: 'bg-purple-50', icon: 'text-purple-600', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-700'},
}

// ── Hook para calcular el progreso ────────────────────────
export function useSetupProgress() {
  const [completados, setCompletados] = useState([])
  const [checking,    setChecking]    = useState(true)

  useEffect(() => {
    const check = async () => {
      setChecking(true)
      try {
        const { data: fincas } = await api.get('/fincas')
        const results = await Promise.allSettled(
          PASOS.map(p => p.check(fincas))
        )
        const done = PASOS
          .filter((_, i) => results[i].status === 'fulfilled' && results[i].value)
          .map(p => p.id)
        setCompletados(done)
      } catch {}
      finally { setChecking(false) }
    }
    check()
  }, [])

  const total      = PASOS.length
  const completos  = completados.length
  const porcentaje = Math.round((completos / total) * 100)
  const listo      = completos === total
  const siguiente  = PASOS.find(p => !completados.includes(p.id))

  return { completados, checking, total, completos, porcentaje, listo, siguiente }
}

// ── Widget pequeño para el sidebar ───────────────────────
export function SetupWidgetSidebar() {
  const navigate = useNavigate()
  const { completos, total, porcentaje, listo, checking } = useSetupProgress()

  if (checking || listo) return null

  return (
    <button
      onClick={() => navigate('/configuracion')}
      className="w-full mx-3 mb-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors text-left"
      style={{ width: 'calc(100% - 24px)' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle size={13} className="text-amber-400 shrink-0" />
        <p className="text-xs font-display font-semibold text-amber-200">Configuración inicial</p>
      </div>
      {/* Barra de progreso */}
      <div className="h-1.5 rounded-full bg-forest-800 overflow-hidden mb-1.5">
        <div
          className="h-full rounded-full bg-amber-400 transition-all duration-500"
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <p className="text-xs text-forest-300 font-body">
        {completos} de {total} pasos completados
      </p>
    </button>
  )
}

// ── Página completa de configuración ─────────────────────
export default function Configuracion() {
  const navigate  = useNavigate()
  const { completados, checking, total, completos, porcentaje, listo, siguiente } = useSetupProgress()
  const [fincas, setFincas] = useState([])

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data)).catch(() => {})
  }, [])

  if (checking) return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="font-display font-bold text-2xl text-earth-900">Configuración inicial</h1>
        <p className="text-earth-500 text-sm font-body mt-0.5">Verificando estado del sistema...</p>
      </div>
      <PageLoader />
    </div>
  )

  return (
    <div className="space-y-6 fade-in max-w-3xl">

      {/* Header */}
      <div>
        <h1 className="font-display font-bold text-2xl text-earth-900">Configuración inicial</h1>
        <p className="text-earth-500 text-sm font-body mt-0.5">
          Completa estos pasos antes de comenzar a operar el sistema
        </p>
      </div>

      {/* Progreso general */}
      <Card className={listo ? 'border-2 border-forest-400' : ''}>
        <CardBody>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Círculo de progreso */}
            <div className="relative w-20 h-20 shrink-0 mx-auto sm:mx-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="34" fill="none" stroke="#e5d9c9" strokeWidth="8" />
                <circle cx="40" cy="40" r="34" fill="none"
                  stroke={listo ? '#2d855a' : '#f59e0b'}
                  strokeWidth="8"
                  strokeDasharray={`${2 * Math.PI * 34}`}
                  strokeDashoffset={`${2 * Math.PI * 34 * (1 - porcentaje / 100)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display font-bold text-lg text-earth-900">{porcentaje}%</span>
              </div>
            </div>

            <div className="flex-1 text-center sm:text-left">
              {listo ? (
                <>
                  <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                    <CheckCircle size={20} className="text-forest-500" />
                    <h2 className="font-display font-bold text-forest-800 text-lg">¡Sistema listo!</h2>
                  </div>
                  <p className="text-earth-600 font-body text-sm">
                    Todos los pasos están completados. El sistema está configurado y listo para operar.
                  </p>
                  <Button variant="primary" icon={Rocket} className="mt-3"
                    onClick={() => navigate('/')}>
                    Ir al Dashboard
                  </Button>
                </>
              ) : (
                <>
                  <h2 className="font-display font-bold text-earth-900 text-lg mb-1">
                    {completos} de {total} pasos completados
                  </h2>
                  <p className="text-earth-600 font-body text-sm mb-1">
                    {total - completos} paso{total - completos !== 1 ? 's' : ''} pendiente{total - completos !== 1 ? 's' : ''}
                  </p>
                  {siguiente && (
                    <p className="text-xs text-amber-600 font-display font-semibold">
                      Siguiente: {siguiente.titulo}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Barra horizontal */}
            <div className="hidden sm:block w-48">
              <div className="h-3 rounded-full bg-earth-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${listo ? 'bg-forest-500' : 'bg-amber-400'}`}
                  style={{ width: `${porcentaje}%` }}
                />
              </div>
              <p className="text-xs text-earth-500 mt-1 text-right font-body">{completos}/{total} completados</p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Lista de pasos */}
      <div className="space-y-3">
        {PASOS.map((paso, idx) => {
          const done    = completados.includes(paso.id)
          const esNext  = !done && siguiente?.id === paso.id
          const bloqueado = !done && idx > 0 && !completados.includes(PASOS[idx - 1].id)
          const cfg     = COLOR_MAP[paso.color] || COLOR_MAP.forest
          const Icon    = paso.icon

          return (
            <div
              key={paso.id}
              className={`relative rounded-2xl border-2 overflow-hidden transition-all
                ${done
                  ? 'border-forest-300 bg-forest-50'
                  : esNext
                  ? 'border-amber-300 bg-amber-50 shadow-md'
                  : 'border-earth-200 bg-white'
                }
                ${bloqueado ? 'opacity-50' : ''}
              `}
            >
              {/* Barra lateral de estado */}
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                done ? 'bg-forest-500' : esNext ? 'bg-amber-400' : 'bg-earth-200'
              }`} />

              <div className="flex items-start gap-4 p-4 pl-5">
                {/* Número / Check */}
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2
                  ${done
                    ? 'bg-forest-500 border-forest-500'
                    : esNext
                    ? `${cfg.bg} ${cfg.border}`
                    : 'bg-earth-100 border-earth-200'
                  }`}>
                  {done
                    ? <CheckCircle size={20} className="text-white" />
                    : <Icon size={18} className={esNext ? cfg.icon : 'text-earth-400'} />
                  }
                </div>

                {/* Contenido */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-display font-bold px-2 py-0.5 rounded-full ${
                      done ? 'bg-forest-100 text-forest-700' :
                      esNext ? 'bg-amber-100 text-amber-700' :
                      'bg-earth-100 text-earth-500'
                    }`}>
                      Paso {paso.orden}
                    </span>
                    {done && <span className="text-xs text-forest-600 font-display font-semibold">✓ Completado</span>}
                    {esNext && <span className="text-xs text-amber-600 font-display font-semibold animate-pulse">← Siguiente</span>}
                  </div>
                  <h3 className={`font-display font-bold mt-1 ${done ? 'text-forest-800' : 'text-earth-900'}`}>
                    {paso.titulo}
                  </h3>
                  <p className="text-sm text-earth-600 font-body mt-0.5">{paso.descripcion}</p>
                </div>

                {/* Botón de acción */}
                {!done && !bloqueado && (
                  <Button
                    variant={esNext ? 'primary' : 'secondary'}
                    size="sm"
                    icon={ChevronRight}
                    onClick={() => navigate(paso.link)}
                    className="shrink-0"
                  >
                    {paso.link_label}
                  </Button>
                )}

                {done && (
                  <button onClick={() => navigate(paso.link)}
                    className="shrink-0 p-2 rounded-xl hover:bg-forest-100 transition-colors text-forest-400">
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Consejo final */}
      <Card>
        <CardBody className="py-3">
          <p className="text-xs text-earth-500 text-center font-body">
            💡 <strong>Consejo:</strong> Sigue el orden de los pasos — cada uno depende del anterior.
            Una vez completados, el sistema estará listo para registrar pinches, cosechas, bunches y ventas.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}
