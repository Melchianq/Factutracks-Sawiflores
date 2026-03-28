import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, X, AlertTriangle, AlertCircle, Info,
         RefreshCw, CheckCheck } from 'lucide-react'
import useNotifStore from '../store/notificaciones'
import useAuthStore  from '../store/auth'

// ── Icono y colores por nivel ─────────────────────────────
const NIVEL = {
  error: {
    icon:   AlertCircle,
    bg:     'bg-red-50',
    border: 'border-red-200',
    icon_color: 'text-red-500',
    badge:  'bg-red-500',
    dot:    'bg-red-500',
  },
  warning: {
    icon:   AlertTriangle,
    bg:     'bg-amber-50',
    border: 'border-amber-200',
    icon_color: 'text-amber-500',
    badge:  'bg-amber-500',
    dot:    'bg-amber-400',
  },
  info: {
    icon:   Info,
    bg:     'bg-blue-50',
    border: 'border-blue-200',
    icon_color: 'text-blue-500',
    badge:  'bg-blue-500',
    dot:    'bg-blue-400',
  },
}

const TIPO_LABEL = {
  cosecha_urgente:  '🌿 Cosecha urgente',
  cosecha_proxima:  '📅 Cosecha próxima',
  stock_bajo:       '📦 Stock bajo',
  sin_stock:        '🚫 Sin stock',
  orden_sin_picking:'🛒 Picking pendiente',
  bunch_baja:       '⚠ Alta merma',
}

export default function NotificacionesBell() {
  const { user }   = useAuthStore()
  const { alertas, total, errores, warnings, loading, cargar,
          iniciarPolling, detenerPolling, descartar, limpiarTodas } = useNotifStore()
  const navigate   = useNavigate()
  const [open,     setOpen]     = useState(false)
  const [fincaId,  setFincaId]  = useState(user?.fincas?.[0] || '')
  const [fincas,   setFincas]   = useState(user?.fincas || [])
  const panelRef   = useRef(null)

  // Iniciar polling al montar
  useEffect(() => {
    if (fincaId) iniciarPolling(fincaId)
    return () => detenerPolling()
  }, [fincaId])

  // Cerrar panel al hacer click fuera
  useEffect(() => {
    const handler = e => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleNavegar = (alerta) => {
    setOpen(false)
    if (alerta.link) navigate(alerta.link)
  }

  // Color del badge principal
  const badgeColor = errores > 0 ? 'bg-red-500' : warnings > 0 ? 'bg-amber-500' : 'bg-forest-500'

  return (
    <div className="relative" ref={panelRef}>
      {/* Botón campana */}
      <button
        onClick={() => setOpen(o => !o)}
        className="relative p-2 rounded-xl hover:bg-earth-100 transition-colors text-earth-500 hover:text-earth-700"
      >
        <Bell size={18} className={total > 0 ? 'text-earth-700' : ''} />
        {total > 0 && (
          <span className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full
            ${badgeColor} text-white text-[10px] font-display font-bold
            flex items-center justify-center leading-none`}>
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      {/* Panel desplegable */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white rounded-2xl shadow-xl border border-earth-100 z-50 overflow-hidden fade-in">

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-earth-100 bg-earth-50">
            <div className="flex items-center gap-2">
              <Bell size={15} className="text-earth-600" />
              <h3 className="font-display font-semibold text-earth-900 text-sm">Notificaciones</h3>
              {total > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-display font-bold text-white ${badgeColor}`}>
                  {total}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {/* Selector de finca */}
              <select
                value={fincaId}
                onChange={e => setFincaId(e.target.value)}
                className="text-xs font-body border border-earth-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-forest-400"
              >
                {user?.fincas?.map(f => (
                  typeof f === 'object'
                    ? <option key={f.id} value={f.id}>{f.codigo}</option>
                    : <option key={f} value={f}>Finca {f}</option>
                ))}
              </select>
              <button
                onClick={() => cargar(fincaId)}
                className="p-1.5 rounded-lg hover:bg-earth-100 transition-colors text-earth-500"
                title="Actualizar"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              </button>
              {alertas.length > 0 && (
                <button
                  onClick={limpiarTodas}
                  className="p-1.5 rounded-lg hover:bg-earth-100 transition-colors text-earth-500"
                  title="Descartar todas"
                >
                  <CheckCheck size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Resumen rápido */}
          {(errores > 0 || warnings > 0) && (
            <div className="flex gap-2 px-4 py-2 bg-white border-b border-earth-50">
              {errores > 0 && (
                <span className="flex items-center gap-1 text-xs font-display font-semibold text-red-600 bg-red-50 px-2 py-1 rounded-lg">
                  <AlertCircle size={11} /> {errores} urgente{errores !== 1 ? 's' : ''}
                </span>
              )}
              {warnings > 0 && (
                <span className="flex items-center gap-1 text-xs font-display font-semibold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg">
                  <AlertTriangle size={11} /> {warnings} aviso{warnings !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          )}

          {/* Lista de alertas */}
          <div className="max-h-[420px] overflow-y-auto scrollbar-thin">
            {loading && alertas.length === 0 ? (
              <div className="flex items-center justify-center py-10">
                <div className="w-6 h-6 border-2 border-forest-200 border-t-forest-600 rounded-full animate-spin" />
              </div>
            ) : alertas.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center px-6">
                <div className="w-12 h-12 rounded-full bg-forest-50 flex items-center justify-center mb-3">
                  <Bell size={20} className="text-forest-400" />
                </div>
                <p className="font-display font-semibold text-earth-700 text-sm">Todo en orden</p>
                <p className="text-xs text-earth-400 mt-1">No hay alertas activas para esta finca</p>
              </div>
            ) : (
              <div className="divide-y divide-earth-50">
                {alertas.map(alerta => {
                  const cfg = NIVEL[alerta.nivel] || NIVEL.info
                  const Icon = cfg.icon
                  return (
                    <div
                      key={alerta.id}
                      className={`group relative flex gap-3 px-4 py-3 hover:bg-earth-50/50 transition-colors cursor-pointer ${cfg.bg}`}
                      onClick={() => handleNavegar(alerta)}
                    >
                      {/* Icono */}
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cfg.bg} border ${cfg.border}`}>
                        <Icon size={14} className={cfg.icon_color} />
                      </div>

                      {/* Contenido */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className={`inline-block text-[10px] font-display font-bold uppercase tracking-wide mb-0.5 ${cfg.icon_color}`}>
                              {TIPO_LABEL[alerta.tipo] || alerta.tipo}
                            </span>
                            <p className="text-sm font-display font-semibold text-earth-900 leading-tight">
                              {alerta.titulo}
                            </p>
                          </div>
                          {/* Botón descartar */}
                          <button
                            onClick={e => { e.stopPropagation(); descartar(alerta.id) }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-earth-200 transition-all text-earth-400 shrink-0"
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <p className="text-xs text-earth-600 font-body mt-0.5 line-clamp-2">
                          {alerta.mensaje}
                        </p>
                        {alerta.link_label && (
                          <p className={`text-xs font-display font-semibold mt-1 ${cfg.icon_color}`}>
                            {alerta.link_label} →
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-earth-100 bg-earth-50">
            <p className="text-xs text-earth-400 text-center font-body">
              Actualización automática cada 5 min
              {loading && <span className="ml-1">· <span className="text-forest-500">actualizando...</span></span>}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
