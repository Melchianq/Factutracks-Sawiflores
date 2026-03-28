import { create } from 'zustand'
import api from '../api/client'

const useAuthStore = create((set) => ({
  user:        JSON.parse(localStorage.getItem('user') || 'null'),
  loading:     false,
  error:       null,
  suscError:   null,  // { code, estado, vencio } cuando hay problema de suscripción

  login: async (email, password) => {
    set({ loading: true, error: null, suscError: null })
    try {
      const { data } = await api.post('/auth/login', { email, password })
      localStorage.setItem('accessToken',  data.accessToken)
      localStorage.setItem('refreshToken', data.refreshToken)
      localStorage.setItem('user',         JSON.stringify(data.user))
      set({ user: data.user, loading: false })
      return true
    } catch (err) {
      const status = err.response?.status
      const body   = err.response?.data

      // Error 402 = problema de suscripción
      if (status === 402) {
        set({
          loading:   false,
          error:     null,
          suscError: {
            code:   body?.code   || 'SUSCRIPCION_VENCIDA',
            estado: body?.estado || 'vencida',
            vencio: body?.vencio || null,
          }
        })
        return false
      }

      set({
        error:   err.response?.data?.message || 'Error de conexión',
        loading: false,
      })
      return false
    }
  },

  logout: async () => {
    try { await api.post('/auth/logout') } catch {}
    localStorage.clear()
    set({ user: null, suscError: null })
  },

  clearError:    () => set({ error: null, suscError: null }),
  clearSuscError:() => set({ suscError: null }),
}))

export default useAuthStore
