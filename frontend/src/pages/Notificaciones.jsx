import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, AlertCircle, AlertTriangle, RefreshCw,
         CheckCheck, ArrowRight, Filter } from 'lucide-react'
import useNotifStore from '../store/notificaciones'
import useAuthStore  from '../store/auth'
import { Button, Card, CardHeader, CardBody, PageLoader } from '../components/ui'

const NIVEL_CONFIG = {
  error: {
    label:      'Urgente',
    bg:         'bg-red-50',
    border:     'border-red-300',
    icon:       AlertCircle,
    icon_color: 'text-red-500',
    badge:      'bg-red-100 text-red-700',
    left_bar:   'bg-red-500',
  },
  warning: {
    label:      'Aviso',
    bg:         'bg-amber-50',
    border:     'border-amber-200',
    icon:       AlertTriangle,
    icon_color: 'text-amber-500',
    badge:      'bg-amber-100 text-amber-700',
    left_bar:   'bg-amber-400',
  },
}

const TIPO_LABEL = {
  cosecha_urgente:   '🌿 Cosecha urgente',
  cosecha_proxima:   '📅 Cosecha próxima',
  stock_bajo:        '📦 Stock bajo',
  sin_stock:         '🚫 Sin stock',
  orden_sin_picking: '🛒 Picking pendiente',
  bunch_baja:        '⚠ Alta merma',
}

export default function Notificaciones() {
  const { user }   = useAuthStore()
  const navigate   = useNavigate()
  const { alertas, total, errores, warnings, loading,
          cargar, descartar, limpiarTodas } = useNotifStore()

  const [fincas,   setFincas]   = useState([])
  const [fincaId,  setFincaId]  = useState(user?.fincas?.[0] || '')
  const [filtro,   setFiltro]   = useState('todos') // todos | error | warning

  useEffect(() => {
    import('../api/client').then(({ default: api }) => {
      api.get('/fincas').then(r => setFincas(r.data))
    })
  }, [])

  useEffect(() => {
    if (fincaId) cargar(fincaId)
  }, [fincaId])

  const alertasFiltradas = filtro === 'todos'
    ? alertas
    : alertas.filter(a => a.nivel === filtro)

  const handleNavegar = alerta => {
    if (alerta.link) navigate(alerta.link)
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Notificaciones</h1>
          <p className="text-earth-500 text-sm font-body">Alertas automáticas del sistema</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="secondary" icon={RefreshCw} onClick={() => cargar(fincaId)} loading={loading}>
            Actualizar
          </Button>
          {alertas.length > 0 && (
            <Button variant="ghost" icon={CheckCheck} onClick={limpiarTodas}>
              Descartar todo
            </Button>
          )}
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className={`border-2 cursor-pointer transition-all ${filtro === 'todos' ? 'border-forest-400 ring-1 ring-forest-300' : 'border-earth-100'}`}
          onClick={() => setFiltro('todos')}>
          <CardBody className="flex items-center gap-4 py-4">
            <div className="w-10 h-10 rounded-xl bg-earth-100 flex items-center justify-center">
              <Bell size={20} className="text-earth-600" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-earth-900">{total}</p>
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide">Total alertas</p>
            </div>
          </CardBody>
        </Card>

        <Card className={`border-2 cursor-pointer transition-all ${filtro === 'error' ? 'border-red-400 ring-1 ring-red-200' : 'border-earth-100'}`}
          onClick={() => setFiltro(filtro === 'error' ? 'todos' : 'error')}>
          <CardBody className="flex items-center gap-4 py-4">
            <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
              <AlertCircle size={20} className="text-red-500" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-red-600">{errores}</p>
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide">Urgentes</p>
            </div>
          </CardBody>
        </Card>

        <Card className={`border-2 cursor-pointer transition-all ${filtro === 'warning' ? 'border-amber-400 ring-1 ring-amber-200' : 'border-earth-100'}`}
          onClick={() => setFiltro(filtro === 'warning' ? 'todos' : 'warning')}>
          <CardBody className="flex items-center gap-4 py-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <AlertTriangle size={20} className="text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-display font-bold text-amber-600">{warnings}</p>
              <p className="text-xs text-earth-500 font-display font-medium uppercase tracking-wide">Avisos</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Lista de alertas */}
      {loading && alertas.length === 0 ? <PageLoader /> : alertasFiltradas.length === 0 ? (
        <Card>
          <CardBody>
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-forest-50 flex items-center justify-center mb-4">
                <Bell size={32} className="text-forest-400" />
              </div>
              <p className="font-display font-bold text-earth-800 text-lg">
                {filtro === 'todos' ? 'Todo en orden' : `Sin alertas de tipo "${filtro === 'error' ? 'urgente' : 'aviso'}"`}
              </p>
              <p className="text-earth-400 text-sm mt-1">
                {filtro === 'todos'
                  ? 'No hay alertas activas para esta finca en este momento'
                  : 'Prueba cambiando el filtro'}
              </p>
            </div>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {alertasFiltradas.map(alerta => {
            const cfg = NIVEL_CONFIG[alerta.nivel] || NIVEL_CONFIG.warning
            const Icon = cfg.icon
            return (
              <div
                key={alerta.id}
                className={`relative flex gap-0 rounded-2xl border overflow-hidden shadow-card hover:shadow-card-hover transition-all cursor-pointer group ${cfg.border}`}
                onClick={() => handleNavegar(alerta)}
              >
                {/* Barra lateral de color */}
                <div className={`w-1.5 shrink-0 ${cfg.left_bar}`} />

                <div className={`flex-1 flex items-start gap-4 p-4 ${cfg.bg}`}>
                  {/* Icono */}
                  <div className={`w-10 h-10 rounded-xl bg-white/80 border ${cfg.border} flex items-center justify-center shrink-0`}>
                    <Icon size={18} className={cfg.icon_color} />
                  </div>

                  {/* Contenido */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {/* Tipo badge */}
                        <span className={`inline-block text-xs font-display font-bold px-2 py-0.5 rounded-full mb-1 ${cfg.badge}`}>
                          {TIPO_LABEL[alerta.tipo] || alerta.tipo}
                        </span>
                        <h3 className="font-display font-bold text-earth-900">{alerta.titulo}</h3>
                        <p className="text-sm text-earth-600 font-body mt-1">{alerta.mensaje}</p>

                        {/* Meta info según tipo */}
                        {alerta.tipo === 'cosecha_proxima' && alerta.meta?.camas && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {alerta.meta.camas.slice(0, 5).map((c, i) => (
                              <span key={i} className="text-xs px-2 py-0.5 rounded-lg bg-white/70 border border-amber-200 text-amber-800 font-display font-medium">
                                {c.variedad} · {c.bloque} {c.cama}
                              </span>
                            ))}
                            {alerta.meta.camas.length > 5 && (
                              <span className="text-xs text-earth-500">+{alerta.meta.camas.length - 5} más</span>
                            )}
                          </div>
                        )}

                        {alerta.tipo === 'stock_bajo' && alerta.meta && (
                          <div className="mt-2 flex items-center gap-3">
                            <div className="w-3 h-3 rounded-full border border-earth-300"
                              style={{ backgroundColor: alerta.meta.color || '#ccc' }} />
                            <span className="text-xs text-earth-600">
                              {alerta.meta.bunches} bunches · {alerta.meta.tallos?.toLocaleString()} tallos
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Acción */}
                      <div className="flex items-center gap-2 shrink-0">
                        {alerta.link && (
                          <span className={`text-xs font-display font-semibold flex items-center gap-1 ${cfg.icon_color} opacity-0 group-hover:opacity-100 transition-opacity`}>
                            {alerta.link_label} <ArrowRight size={12} />
                          </span>
                        )}
                        <button
                          onClick={e => { e.stopPropagation(); descartar(alerta.id) }}
                          className="p-1.5 rounded-lg bg-white/60 hover:bg-white transition-colors text-earth-400 hover:text-earth-700"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Nota informativa */}
      <Card>
        <CardBody className="py-3">
          <p className="text-xs text-earth-400 text-center font-body">
            Las notificaciones se calculan en tiempo real desde la base de datos.
            Se actualizan automáticamente cada 5 minutos. Puedes descartarlas
            localmente — se volverán a mostrar si la condición persiste.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}
