import { useEffect, useState } from 'react'
import { QrCode, CheckCircle, AlertCircle, Package } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardBody, CardHeader, StateBadge, Select, PageLoader } from '../../components/ui'
import Scanner from '../../components/Scanner'

export default function Picking() {
  const { user } = useAuthStore()
  const [ordenes,   setOrdenes]   = useState([])
  const [ordenId,   setOrdenId]   = useState('')
  const [orden,     setOrden]     = useState(null)
  const [scanning,  setScanning]  = useState(false)
  const [history,   setHistory]   = useState([])
  const [loading,   setLoading]   = useState(false)

  useEffect(() => {
    api.get('/ventas/ordenes?estado=confirmada')
      .then(r => setOrdenes(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!ordenId) return
    setLoading(true)
    api.get(`/ventas/ordenes/${ordenId}`)
      .then(r => setOrden(r.data))
      .catch(() => toast.error('Error cargando orden'))
      .finally(() => setLoading(false))
  }, [ordenId])

  const handleScan = async codigo => {
    if (!ordenId) {
      toast.error('Selecciona una orden primero')
      return
    }
    const t = toast.loading('Asignando bunch...')
    try {
      const { data } = await api.post('/ventas/picking', { orden_id: parseInt(ordenId), codigo_barras: codigo })
      toast.dismiss(t)
      toast.success(`✓ ${data.bunch.variedad} ${data.bunch.grado} ${data.bunch.longitud}`)
      setHistory(h => [{ ...data.bunch, codigo_barras: codigo, scanned_at: new Date().toISOString() }, ...h])
      // Recargar orden para actualizar tallos asignados
      api.get(`/ventas/ordenes/${ordenId}`).then(r => setOrden(r.data))
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al asignar bunch')
    }
  }

  const progreso = (item) => {
    const pct = item.tallos_pedidos > 0
      ? Math.min(100, Math.round(item.tallos_asignados / item.tallos_pedidos * 100))
      : 0
    return pct
  }

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="font-display font-bold text-2xl text-earth-900">Picking</h1>
        <p className="text-earth-500 text-sm font-body">Escanea bunches para asignarlos a una orden</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel izquierdo — Scanner */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900">Orden de picking</h3>
            </CardHeader>
            <CardBody className="space-y-4">
              <Select
                label="Seleccionar orden"
                value={ordenId}
                onChange={e => { setOrdenId(e.target.value); setHistory([]) }}
              >
                <option value="">— Selecciona una orden —</option>
                {ordenes.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.numero} — {o.cliente} ({o.canal})
                  </option>
                ))}
              </Select>

              {ordenId && (
                <button
                  onClick={() => setScanning(s => !s)}
                  className={`w-full flex items-center justify-center gap-3 py-4 rounded-2xl border-2 border-dashed transition-all font-display font-semibold text-sm
                    ${scanning
                      ? 'border-forest-400 bg-forest-50 text-forest-700'
                      : 'border-earth-300 hover:border-forest-400 hover:bg-forest-50 text-earth-600 hover:text-forest-700'}`}
                >
                  <QrCode size={20} />
                  {scanning ? 'Detener escaneo' : 'Iniciar escaneo con cámara'}
                </button>
              )}

              {scanning && ordenId && (
                <div className="rounded-2xl overflow-hidden">
                  <Scanner onScan={handleScan} active={scanning} />
                </div>
              )}
            </CardBody>
          </Card>

          {/* Historial del picking actual */}
          {history.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold text-earth-900">Escaneados</h3>
                  <span className="text-xs font-display font-semibold text-forest-600 bg-forest-50 px-2.5 py-1 rounded-full">
                    {history.length} bunches
                  </span>
                </div>
              </CardHeader>
              <CardBody className="p-0 max-h-64 overflow-y-auto scrollbar-thin">
                <div className="divide-y divide-earth-50">
                  {history.map((b, i) => (
                    <div key={i} className="flex items-center gap-3 px-5 py-2.5">
                      <CheckCircle size={16} className="text-forest-500 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-display font-medium text-earth-800">{b.variedad}</p>
                        <p className="text-xs font-mono text-earth-400 truncate">{b.codigo_barras}</p>
                      </div>
                      <span className="text-xs text-earth-500 shrink-0">{b.grado} {b.longitud}</span>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        {/* Panel derecho — Detalle de orden */}
        <div>
          {!ordenId ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Package size={40} className="text-earth-300 mb-3" />
                  <p className="font-display font-medium text-earth-600">Selecciona una orden para comenzar</p>
                </div>
              </CardBody>
            </Card>
          ) : loading ? <PageLoader /> : orden ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs text-earth-500">{orden.numero}</p>
                    <h3 className="font-display font-semibold text-earth-900 mt-0.5">{orden.cliente}</h3>
                  </div>
                  <StateBadge state={orden.estado} />
                </div>
              </CardHeader>
              <CardBody className="space-y-3">
                {orden.items?.map(item => {
                  const pct = progreso(item)
                  const completo = pct >= 100
                  return (
                    <div key={item.id} className={`p-3 rounded-xl border transition-all ${completo ? 'border-forest-200 bg-forest-50' : 'border-earth-200 bg-white'}`}>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <p className="font-display font-semibold text-earth-900 text-sm">{item.variedad}</p>
                          <p className="text-xs text-earth-500">{item.grado} · {item.longitud}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-sm font-display font-bold ${completo ? 'text-forest-700' : 'text-earth-700'}`}>
                            {item.tallos_asignados} / {item.tallos_pedidos}
                          </p>
                          <p className="text-xs text-earth-500">tallos</p>
                        </div>
                      </div>
                      {/* Barra de progreso */}
                      <div className="h-1.5 rounded-full bg-earth-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${completo ? 'bg-forest-500' : 'bg-amber-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className={`text-xs mt-1 font-display font-semibold ${completo ? 'text-forest-600' : 'text-amber-600'}`}>
                        {completo ? '✓ Completo' : `${pct}% completado`}
                      </p>
                    </div>
                  )
                })}
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
