import { useEffect, useState, useRef } from 'react'
import { Plus, QrCode, CheckCircle, XCircle, Package,
         ClipboardList, Lock, Trash2, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import {
  Button, Card, CardHeader, CardBody, Modal,
  Input, Select, PageLoader, EmptyState, StateBadge, Badge
} from '../../components/ui'
import Scanner from '../../components/Scanner'

// ── Estados del inventario ────────────────────────────────
const ESTADO_COLOR = {
  en_proceso: 'amber',
  finalizado: 'green',
  cancelado:  'red',
}

export default function InventarioFisico() {
  const { user } = useAuthStore()
  const [fincas,       setFincas]       = useState([])
  const [fincaId,      setFincaId]      = useState(user?.fincas?.[0] || '')
  const [inventarios,  setInventarios]  = useState([])
  const [loading,      setLoading]      = useState(true)

  // Inventario activo (sesión de escaneo)
  const [activo,       setActivo]       = useState(null)   // inventario en_proceso seleccionado
  const [detalle,      setDetalle]      = useState([])     // bunches escaneados
  const [resumen,      setResumen]      = useState([])     // resumen al cerrar
  const [scanning,     setScanning]     = useState(false)

  // Modals
  const [modalNuevo,   setModalNuevo]   = useState(false)
  const [modalCerrar,  setModalCerrar]  = useState(false)
  const [modalResumen, setModalResumen] = useState(false)

  // Form nuevo inventario
  const [form, setForm] = useState({ nombre: '', finca_id: '' })

  // Input manual de código
  const [codigoManual, setCodigoManual] = useState('')
  const inputRef = useRef(null)

  // Cargar inventarios de la finca
  const loadInventarios = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const { data } = await api.get(`/inventarios?finca_id=${fincaId}`)
      setInventarios(data)
    } catch {
      // endpoint puede no existir aún — manejamos silencioso
      setInventarios([])
    } finally { setLoading(false) }
  }

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
  }, [])

  useEffect(() => { loadInventarios() }, [fincaId])

  // Cargar detalle del inventario activo
  const loadDetalle = async inv => {
    try {
      const { data } = await api.get(`/inventarios/${inv.id}/detalle`)
      setDetalle(data)
    } catch { setDetalle([]) }
  }

  const seleccionarInventario = async inv => {
    setActivo(inv)
    setScanning(false)
    await loadDetalle(inv)
  }

  // ── Crear inventario ──────────────────────────────────
  const handleCrear = async e => {
    e.preventDefault()
    const t = toast.loading('Iniciando inventario...')
    try {
      const { data } = await api.post('/inventarios', {
        finca_id: fincaId,
        nombre:   form.nombre || `Inventario ${format(new Date(), "dd/MM/yyyy HH:mm")}`,
      })
      toast.dismiss(t)
      toast.success('Inventario iniciado')
      setModalNuevo(false)
      await loadInventarios()
      // Seleccionar el recién creado
      const { data: inv } = await api.get(`/inventarios/${data.id}`)
      seleccionarInventario(inv)
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al crear')
    }
  }

  // ── Escanear bunch ────────────────────────────────────
  const handleScan = async codigo => {
    if (!activo || activo.estado !== 'en_proceso') return
    await procesarCodigo(codigo)
  }

  const handleManual = async e => {
    e.preventDefault()
    if (!codigoManual.trim()) return
    await procesarCodigo(codigoManual.trim())
    setCodigoManual('')
    inputRef.current?.focus()
  }

  const procesarCodigo = async codigo => {
    const t = toast.loading('Verificando...')
    try {
      const { data } = await api.post('/inventarios/escanear', {
        inventario_id: activo.id,
        codigo_barras: codigo,
      })
      toast.dismiss(t)
      toast.success(`✓ ${data.bunch.variedad} — ${data.bunch.grado} ${data.bunch.longitud}`, { duration: 1500 })
      // Agregar al detalle local
      setDetalle(d => [{
        bunch_id:      data.bunch.id,
        codigo_barras: codigo,
        variedad:      data.bunch.variedad,
        grado:         data.bunch.grado,
        longitud:      data.bunch.longitud,
        scanned_at:    new Date().toISOString(),
      }, ...d])
    } catch (err) {
      toast.dismiss(t)
      const msg = err.response?.data?.message || 'Error'
      if (msg.includes('ya escaneado')) {
        toast.error('⚠ Ya fue escaneado', { duration: 1500 })
      } else if (msg.includes('no encontrado')) {
        toast.error('✗ Código no encontrado', { duration: 1500 })
      } else {
        toast.error(msg, { duration: 2000 })
      }
    }
  }

  // ── Cerrar inventario ─────────────────────────────────
  const handleCerrar = async () => {
    const t = toast.loading('Cerrando inventario...')
    try {
      const { data } = await api.put(`/inventarios/${activo.id}/cerrar`)
      toast.dismiss(t)
      toast.success('Inventario cerrado correctamente')
      setModalCerrar(false)
      setResumen(data.resumen || [])
      setModalResumen(true)
      setScanning(false)
      await loadInventarios()
      setActivo(prev => ({ ...prev, estado: 'finalizado' }))
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al cerrar')
    }
  }

  // ── Exportar CSV del detalle ──────────────────────────
  const exportarCSV = () => {
    if (!detalle.length) return
    const headers = ['Código barras', 'Variedad', 'Grado', 'Longitud', 'Fecha escaneo']
    const rows = detalle.map(d => [
      d.codigo_barras, d.variedad, d.grado, d.longitud,
      format(new Date(d.scanned_at), 'dd/MM/yyyy HH:mm'),
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `inventario-${activo.id}-${format(new Date(),'yyyyMMdd')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Agrupar detalle por variedad (para mini-resumen) ──
  const porVariedad = detalle.reduce((acc, d) => {
    const key = `${d.variedad}|${d.grado}|${d.longitud}`
    if (!acc[key]) acc[key] = { variedad: d.variedad, grado: d.grado, longitud: d.longitud, total: 0 }
    acc[key].total++
    return acc
  }, {})

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Inventario Físico</h1>
          <p className="text-earth-500 text-sm font-body">Conteo de bunches en cuarto frío</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => { setFincaId(e.target.value); setActivo(null) }}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="primary" icon={Plus} onClick={() => setModalNuevo(true)}>Nuevo inventario</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Lista de inventarios ── */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <ClipboardList size={16} /> Sesiones
            </h3>
          </CardHeader>
          <CardBody className="p-0">
            {loading ? <PageLoader /> : inventarios.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Sin inventarios"
                description="Crea una nueva sesión para comenzar el conteo."
                action={<Button variant="primary" size="sm" icon={Plus} onClick={() => setModalNuevo(true)}>Nuevo</Button>}
              />
            ) : (
              <div className="divide-y divide-earth-50">
                {inventarios.map(inv => (
                  <button key={inv.id} onClick={() => seleccionarInventario(inv)}
                    className={`w-full flex items-start gap-3 px-4 py-3.5 text-left hover:bg-earth-50 transition-colors
                      ${activo?.id === inv.id ? 'bg-forest-50 border-l-2 border-forest-500' : ''}`}>
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      inv.estado === 'en_proceso' ? 'bg-amber-400 animate-pulse' :
                      inv.estado === 'finalizado' ? 'bg-forest-500' : 'bg-earth-300'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-earth-900 text-sm truncate">{inv.nombre}</p>
                      <p className="text-xs text-earth-500 mt-0.5">
                        {format(new Date(inv.fecha_inicio), "dd MMM yyyy HH:mm", { locale: es })}
                      </p>
                      <div className="mt-1.5">
                        <Badge variant={ESTADO_COLOR[inv.estado] || 'default'}>
                          {inv.estado === 'en_proceso' ? 'En proceso' :
                           inv.estado === 'finalizado' ? 'Finalizado' : 'Cancelado'}
                        </Badge>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* ── Panel de escaneo ── */}
        <div className="lg:col-span-2 space-y-4">
          {!activo ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Package size={48} className="text-earth-300 mb-4" />
                  <p className="font-display font-semibold text-earth-600 text-lg">Selecciona un inventario</p>
                  <p className="text-earth-400 text-sm mt-1">o crea una nueva sesión para comenzar</p>
                </div>
              </CardBody>
            </Card>
          ) : (
            <>
              {/* Info de la sesión activa */}
              <Card>
                <CardBody className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4">
                  <div>
                    <p className="font-display font-bold text-earth-900">{activo.nombre}</p>
                    <p className="text-xs text-earth-500 mt-0.5">
                      Iniciado: {format(new Date(activo.fecha_inicio), "dd/MM/yyyy HH:mm", { locale: es })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Contador total */}
                    <div className="text-center px-4 py-2 rounded-xl bg-forest-50 border border-forest-200">
                      <p className="text-2xl font-display font-bold text-forest-700">{detalle.length}</p>
                      <p className="text-xs text-forest-600 font-display font-medium">Bunches</p>
                    </div>
                    <Badge variant={ESTADO_COLOR[activo.estado] || 'default'}>
                      {activo.estado === 'en_proceso' ? 'En proceso' : 'Finalizado'}
                    </Badge>
                  </div>
                </CardBody>
              </Card>

              {activo.estado === 'en_proceso' && (
                <>
                  {/* Opciones de escaneo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Cámara */}
                    <Card>
                      <CardHeader className="py-3">
                        <h3 className="font-display font-semibold text-earth-900 text-sm flex items-center gap-2">
                          <QrCode size={15} /> Escaneo con cámara
                        </h3>
                      </CardHeader>
                      <CardBody className="space-y-3 pt-0">
                        <button onClick={() => setScanning(s => !s)}
                          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed
                            font-display font-semibold text-sm transition-all
                            ${scanning
                              ? 'border-forest-400 bg-forest-50 text-forest-700'
                              : 'border-earth-300 hover:border-forest-400 hover:bg-forest-50 text-earth-600'}`}>
                          <QrCode size={18} />
                          {scanning ? 'Detener cámara' : 'Activar cámara'}
                        </button>
                        {scanning && (
                          <div className="rounded-xl overflow-hidden">
                            <Scanner onScan={handleScan} active={scanning} />
                          </div>
                        )}
                      </CardBody>
                    </Card>

                    {/* Manual / Lector USB */}
                    <Card>
                      <CardHeader className="py-3">
                        <h3 className="font-display font-semibold text-earth-900 text-sm">
                          Ingreso manual / lector USB
                        </h3>
                      </CardHeader>
                      <CardBody className="space-y-3 pt-0">
                        <p className="text-xs text-earth-500">
                          Conecta un lector USB o escribe el código directamente. Presiona Enter para registrar.
                        </p>
                        <form onSubmit={handleManual} className="flex gap-2">
                          <input
                            ref={inputRef}
                            value={codigoManual}
                            onChange={e => setCodigoManual(e.target.value)}
                            placeholder="ECU01-FREED-..."
                            autoFocus
                            className="flex-1 px-3 py-2.5 rounded-xl border border-earth-200 text-sm font-mono
                              focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent bg-earth-50"
                          />
                          <Button type="submit" variant="primary" size="md" disabled={!codigoManual.trim()}>
                            ↵
                          </Button>
                        </form>
                        <p className="text-xs text-earth-400 text-center">
                          💡 El campo mantiene el foco — escanea uno tras otro sin hacer clic
                        </p>
                      </CardBody>
                    </Card>
                  </div>

                  {/* Acciones */}
                  <div className="flex gap-2 justify-end">
                    <Button variant="secondary" icon={Download} onClick={exportarCSV} disabled={!detalle.length}>
                      Exportar CSV
                    </Button>
                    <Button variant="danger" icon={Lock} onClick={() => setModalCerrar(true)} disabled={!detalle.length}>
                      Cerrar inventario
                    </Button>
                  </div>
                </>
              )}

              {activo.estado === 'finalizado' && (
                <div className="flex gap-2 justify-end">
                  <Button variant="secondary" icon={Download} onClick={exportarCSV} disabled={!detalle.length}>
                    Exportar CSV
                  </Button>
                </div>
              )}

              {/* Mini resumen en tiempo real */}
              {Object.keys(porVariedad).length > 0 && (
                <Card>
                  <CardHeader className="py-3">
                    <h3 className="font-display font-semibold text-earth-900 text-sm">Resumen en tiempo real</h3>
                  </CardHeader>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-earth-100">
                          {['Variedad', 'Grado', 'Longitud', 'Bunches'].map(h => (
                            <th key={h} className="px-4 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-earth-50">
                        {Object.values(porVariedad)
                          .sort((a, b) => b.total - a.total)
                          .map((row, i) => (
                          <tr key={i} className="hover:bg-earth-50/50">
                            <td className="px-4 py-2.5 font-display font-semibold text-earth-900">{row.variedad}</td>
                            <td className="px-4 py-2.5 text-earth-700">{row.grado}</td>
                            <td className="px-4 py-2.5 text-earth-700">{row.longitud}</td>
                            <td className="px-4 py-2.5 font-display font-bold text-forest-700">{row.total}</td>
                          </tr>
                        ))}
                        {/* Total */}
                        <tr className="bg-forest-50 border-t-2 border-forest-200">
                          <td colSpan={3} className="px-4 py-2.5 font-display font-bold text-earth-900">TOTAL</td>
                          <td className="px-4 py-2.5 font-display font-bold text-forest-700 text-lg">{detalle.length}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Log de escaneos */}
              {detalle.length > 0 && (
                <Card>
                  <CardHeader className="flex items-center justify-between py-3">
                    <h3 className="font-display font-semibold text-earth-900 text-sm">Log de escaneos</h3>
                    <span className="text-xs text-earth-500">{detalle.length} registros</span>
                  </CardHeader>
                  <CardBody className="p-0 max-h-72 overflow-y-auto scrollbar-thin">
                    <div className="divide-y divide-earth-50">
                      {detalle.map((d, i) => (
                        <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                          <CheckCircle size={14} className="text-forest-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-display font-medium text-earth-800">
                              {d.variedad} <span className="text-earth-500 font-normal">·</span> {d.grado} {d.longitud}
                            </p>
                            <p className="text-xs font-mono text-earth-400 truncate">{d.codigo_barras}</p>
                          </div>
                          <p className="text-xs text-earth-400 shrink-0">
                            {format(new Date(d.scanned_at), 'HH:mm:ss')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal — Nuevo inventario */}
      <Modal open={modalNuevo} onClose={() => setModalNuevo(false)} title="Nueva Sesión de Inventario" size="sm">
        <form onSubmit={handleCrear} className="space-y-4">
          <Input
            label="Nombre de la sesión"
            placeholder={`Inventario ${format(new Date(), "dd/MM/yyyy")}`}
            value={form.nombre}
            onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
          />
          <p className="text-xs text-earth-500">
            Si dejas el nombre vacío se generará automáticamente con la fecha y hora actual.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalNuevo(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Iniciar inventario</Button>
          </div>
        </form>
      </Modal>

      {/* Modal — Confirmar cierre */}
      <Modal open={modalCerrar} onClose={() => setModalCerrar(false)} title="¿Cerrar inventario?" size="sm">
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
            <p className="text-sm text-amber-800 font-body">
              Al cerrar el inventario <strong>no podrás agregar más escaneos</strong>. Se generará el resumen final con los <strong>{detalle.length} bunches</strong> registrados.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 justify-center" onClick={() => setModalCerrar(false)}>Cancelar</Button>
            <Button variant="danger" icon={Lock} className="flex-1 justify-center" onClick={handleCerrar}>Cerrar y finalizar</Button>
          </div>
        </div>
      </Modal>

      {/* Modal — Resumen final */}
      <Modal open={modalResumen} onClose={() => setModalResumen(false)} title="✅ Inventario Finalizado" size="md">
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-forest-50 border border-forest-200 text-center">
            <p className="text-3xl font-display font-bold text-forest-700">{detalle.length}</p>
            <p className="text-sm text-forest-600 font-display font-medium">bunches contados en total</p>
          </div>

          {resumen.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-earth-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-earth-50 border-b border-earth-200">
                    {['Variedad', 'Grado', 'Longitud', 'Bunches'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-earth-100">
                  {resumen.map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2.5 font-display font-semibold text-earth-900">{r.variedad}</td>
                      <td className="px-3 py-2.5 text-earth-700">{r.grado}</td>
                      <td className="px-3 py-2.5 text-earth-700">{r.longitud}</td>
                      <td className="px-3 py-2.5 font-display font-bold text-forest-700">{r.total_bunches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex gap-2">
            <Button variant="secondary" icon={Download} className="flex-1 justify-center" onClick={() => { exportarCSV(); setModalResumen(false) }}>
              Exportar CSV
            </Button>
            <Button variant="primary" className="flex-1 justify-center" onClick={() => setModalResumen(false)}>
              Listo
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
