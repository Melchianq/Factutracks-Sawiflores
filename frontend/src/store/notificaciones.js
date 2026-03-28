import { create } from 'zustand'
import api from '../api/client'

const useNotifStore = create((set, get) => ({
  alertas:   [],
  total:     0,
  errores:   0,
  warnings:  0,
  loading:   false,
  fincaId:   null,
  intervalo: null,

  // Cargar notificaciones de una finca
  cargar: async (fincaId) => {
    if (!fincaId) return
    set({ loading: true, fincaId })
    try {
      const { data } = await api.get(`/notificaciones?finca_id=${fincaId}`)
      set({
        alertas:  data.alertas  || [],
        total:    data.total    || 0,
        errores:  data.errores  || 0,
        warnings: data.warnings || 0,
        loading:  false,
      })
    } catch {
      set({ loading: false })
    }
  },

  // Polling automático cada 5 minutos
  iniciarPolling: (fincaId) => {
    const { detenerPolling, cargar } = get()
    detenerPolling()
    cargar(fincaId)
    const id = setInterval(() => cargar(fincaId), 5 * 60 * 1000)
    set({ intervalo: id })
  },

  detenerPolling: () => {
    const { intervalo } = get()
    if (intervalo) { clearInterval(intervalo); set({ intervalo: null }) }
  },

  // Marcar como vista (eliminar del estado local)
  descartar: (id) => {
    set(s => ({
      alertas:  s.alertas.filter(a => a.id !== id),
      total:    Math.max(0, s.total - 1),
      errores:  s.alertas.find(a => a.id === id)?.nivel === 'error'   ? Math.max(0, s.errores  - 1) : s.errores,
      warnings: s.alertas.find(a => a.id === id)?.nivel === 'warning' ? Math.max(0, s.warnings - 1) : s.warnings,
    }))
  },

  limpiarTodas: () => set({ alertas: [], total: 0, errores: 0, warnings: 0 }),
}))

export default useNotifStore
