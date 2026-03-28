import { AlertTriangle, Phone, Mail, RefreshCw } from 'lucide-react'
import { Flower2 } from 'lucide-react'

export default function SuscripcionVencida({ estado = 'vencida', vencio }) {
  const configs = {
    vencida: {
      emoji:   '⏰',
      titulo:  'Suscripción vencida',
      mensaje: 'Tu período de acceso ha terminado. Contacta al administrador para renovar.',
      color:   'amber',
    },
    suspendida: {
      emoji:   '⚠️',
      titulo:  'Cuenta suspendida',
      mensaje: 'Tu cuenta ha sido suspendida temporalmente. Contacta al soporte.',
      color:   'red',
    },
    cancelada: {
      emoji:   '🚫',
      titulo:  'Suscripción cancelada',
      mensaje: 'Tu suscripción fue cancelada. Contacta al administrador.',
      color:   'red',
    },
    pendiente: {
      emoji:   '⏳',
      titulo:  'Cuenta en revisión',
      mensaje: 'Tu registro fue recibido. Un administrador activará tu cuenta en las próximas horas.',
      color:   'blue',
    },
  }

  const cfg = configs[estado] || configs.vencida

  return (
    <div className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 40%, #f0fdf4 100%)' }}>

      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden"
          style={{ boxShadow: '0 20px 60px -10px rgba(0,0,0,0.12)' }}>

          {/* Header */}
          <div className="bg-gradient-to-r from-forest-800 to-forest-900 px-8 py-6 text-center">
            <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-br from-bloom-400 to-bloom-600
              items-center justify-center mb-3 shadow-lg">
              <Flower2 size={28} className="text-white" />
            </div>
            <h1 className="font-display font-bold text-white text-xl">Florícola</h1>
            <p className="text-forest-300 text-xs font-body mt-0.5">Sistema de Gestión Multi-Finca</p>
          </div>

          {/* Contenido */}
          <div className="px-8 py-8 text-center space-y-5">
            <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center
              ${cfg.color === 'amber' ? 'bg-amber-50' : 'bg-red-50'}`}>
              <span className="text-3xl">{cfg.emoji}</span>
            </div>

            <div>
              <h2 className="font-display font-bold text-xl text-earth-900">{cfg.titulo}</h2>
              <p className="text-earth-600 font-body text-sm mt-2 leading-relaxed">{cfg.mensaje}</p>
              {vencio && (
                <p className="text-xs text-earth-400 mt-2 font-body">
                  Venció el: <span className="font-display font-semibold text-earth-600">
                    {new Date(vencio).toLocaleDateString('es', { day:'2-digit', month:'long', year:'numeric' })}
                  </span>
                </p>
              )}
            </div>

            {/* Contacto */}
            <div className={`p-4 rounded-2xl border ${
              cfg.color === 'amber'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-red-50 border-red-200'
            }`}>
              <p className={`text-xs font-display font-bold uppercase tracking-wide mb-3 ${
                cfg.color === 'amber' ? 'text-amber-700' : 'text-red-700'
              }`}>
                Contacta a soporte
              </p>
              <div className="space-y-2">
                <a href="mailto:soporte@floricola.com"
                  className="flex items-center justify-center gap-2 text-sm font-body text-earth-700 hover:text-forest-700 transition-colors">
                  <Mail size={14} className="text-earth-400" />
                  soporte@floricola.com
                </a>
                <a href="tel:+593999999999"
                  className="flex items-center justify-center gap-2 text-sm font-body text-earth-700 hover:text-forest-700 transition-colors">
                  <Phone size={14} className="text-earth-400" />
                  +593 99 999 9999
                </a>
              </div>
            </div>

            {/* Botón reintentar login */}
            <button
              onClick={() => window.location.href = '/login'}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-earth-200
                text-earth-600 hover:bg-earth-50 transition-colors text-sm font-display font-medium"
            >
              <RefreshCw size={15} />
              Volver al inicio de sesión
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 font-body mt-4">
          © {new Date().getFullYear()} Florícola — Todos los derechos reservados
        </p>
      </div>
    </div>
  )
}
