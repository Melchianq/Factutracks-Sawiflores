import { useEffect, useState } from 'react'
import { Plus, Package, Truck, QrCode, CheckCircle, Box, ArrowRight } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import api from '../api/client'
import useAuthStore from '../store/auth'
import {
  Button, Card, CardHeader, CardBody, Modal,
  Input, Select, PageLoader, EmptyState, StateBadge, Badge
} from '../components/ui'
import Scanner from '../components/Scanner'

const TIPOS_CAJA = {
  full:    { label: 'Full',    bunches: 20, emoji: '📦' },
  half:    { label: 'Half',    bunches: 10, emoji: '📫' },
  quarter: { label: 'Quarter', bunches: 5,  emoji: '📪' },
  ramo:    { label: 'Ramo',    bunches: 1,  emoji: '💐' },
}

const ESTADO_CAJA = {
  armando:   { label: 'Armando',   color: 'amber'  },
  lista:     { label: 'Lista',     color: 'blue'   },
  despachada:{ label: 'Despachada',color: 'green'  },
}

export default function Despacho() {
  const { user } = useAuthStore()
  const [fincas,     setFincas]     = useState([])
  const [fincaId,    setFincaId]    = useState(user?.fincas?.[0] || '')
  const [ordenes,    setOrdenes]    = useState([])
  const [cajas,      setCajas]      = useState([])
  const [loading,    setLoading]    = useState(true)
  const [tab,        setTab]        = useState('cajas') // cajas | despacho
  const [scanning,   setScanning]   = useState(false)

  // Caja activa (armando)
  const [cajaActiva,   setCajaActiva]   = useState(null)
  const [bunchesEnCaja,setBunchesEnCaja]= useState([])

  // Modales
  const [modalCaja,    setModalCaja]    = useState(false)
  const [modalDespacho,setModalDespacho]= useState(false)
  const [cajaDespacho, setCajaDespacho] = useState(null)

  // Formularios
  const [formCaja, setFormCaja] = useState({
    orden_id: '', tipo_caja: 'full',
  })
  const [formDespacho, setFormDespacho] = useState({
    guia_aerea: '', fecha_despacho: format(new Date(), 'yyyy-MM-dd'),
  })

  const loadCajas = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const [c, o] = await Promise.all([
        api.get(`/ventas/cajas?finca_id=${fincaId}`),
        api.get(`/ventas/ordenes?finca_id=${fincaId}&estado=lista`),
      ])
      setCajas(c.data)
      setOrdenes(o.data)
    } catch { setCajas([]); setOrdenes([]) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
  }, [])

  useEffect(() => { loadCajas() }, [fincaId])

  // ── Crear caja ────────────────────────────────────────
  const handleCrearCaja = async e => {
    e.preventDefault()
    const t = toast.loading('Creando caja...')
    try {
      const { data } = await api.post('/ventas/cajas', {
        orden_id:  parseInt(formCaja.orden_id),
        tipo_caja: formCaja.tipo_caja,
        bunch_ids: [],
      })
      toast.dismiss(t)
      toast.success(`Caja ${data.codigo} creada`)
      setModalCaja(false)
      setCajaActiva({ ...data, tipo_caja: formCaja.tipo_caja, estado: 'armando' })
      setBunchesEnCaja([])
      await loadCajas()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al crear caja')
    }
  }

  // ── Escanear bunch para agregar a caja activa ─────────
  const handleScan = async codigo => {
    if (!cajaActiva) return
    const t = toast.loading('Verificando...')
    try {
      const { data: bunch } = await api.get(`/bunches/scan/${encodeURIComponent(codigo)}`)

      if (bunch.estado !== 'reservado' && bunch.estado !== 'en_frio') {
        toast.dismiss(t)
        toast.error(`Bunch en estado '${bunch.estado}' — no se puede empacar`)
        return
      }

      // Verificar que no esté ya en la caja
      if (bunchesEnCaja.find(b => b.codigo_barras === codigo)) {
        toast.dismiss(t)
        toast.error('Bunch ya está en esta caja')
        return
      }

      toast.dismiss(t)
      toast.success(`✓ ${bunch.variedad} ${bunch.grado} ${bunch.longitud}`, { duration: 1200 })
      setBunchesEnCaja(prev => [{ ...bunch, codigo_barras: codigo }, ...prev])
    } catch {
      toast.dismiss(t)
      toast.error('Código no encontrado')
    }
  }

  // ── Quitar bunch de la lista ─────────────────────────
  const quitarBunch = codigo => {
    setBunchesEnCaja(prev => prev.filter(b => b.codigo_barras !== codigo))
  }

  // ── Confirmar caja (empacar) ─────────────────────────
  const confirmarCaja = async () => {
    if (!bunchesEnCaja.length) {
      toast.error('Agrega al menos un bunch a la caja')
      return
    }
    const t = toast.loading('Empacando caja...')
    try {
      await api.put(`/ventas/cajas/${cajaActiva.id}/empacar`, {
        bunch_ids: bunchesEnCaja.map(b => b.id),
      })
      toast.dismiss(t)
      toast.success(`Caja empacada con ${bunchesEnCaja.length} bunches`)
      setCajaActiva(null)
      setBunchesEnCaja([])
      setScanning(false)
      await loadCajas()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al empacar')
    }
  }

  // ── Marcar caja como lista ────────────────────────────
  const marcarLista = async caja => {
    const t = toast.loading('Actualizando...')
    try {
      await api.put(`/ventas/cajas/${caja.id}/estado`, { estado: 'lista' })
      toast.dismiss(t)
      toast.success('Caja marcada como lista')
      await loadCajas()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error')
    }
  }

  // ── Despachar caja ───────────────────────────────────
  const abrirDespacho = caja => {
    setCajaDespacho(caja)
    setFormDespacho({ guia_aerea: '', fecha_despacho: format(new Date(), 'yyyy-MM-dd') })
    setModalDespacho(true)
  }

  const handleDespachar = async e => {
    e.preventDefault()
    const t = toast.loading('Despachando...')
    try {
      await api.put(`/ventas/cajas/${cajaDespacho.id}/despachar`, formDespacho)
      toast.dismiss(t)
      toast.success('Caja despachada correctamente')
      setModalDespacho(false)
      await loadCajas()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al despachar')
    }
  }

  // Agrupar cajas por orden
  const cajasPorOrden = cajas.reduce((acc, c) => {
    const key = c.orden_numero || `Orden #${c.orden_id}`
    if (!acc[key]) acc[key] = { orden: key, cliente: c.cliente, cajas: [] }
    acc[key].cajas.push(c)
    return acc
  }, {})

  const cajasPendientes  = cajas.filter(c => c.estado !== 'despachada')
  const cajasDespachadas = cajas.filter(c => c.estado === 'despachada')

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Cajas y Despacho</h1>
          <p className="text-earth-500 text-sm font-body">Empaque y envío de órdenes</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="primary" icon={Plus} onClick={() => setModalCaja(true)}>Nueva caja</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-earth-100 rounded-xl w-fit">
        {[['cajas','📦 Cajas activas'],['despacho','🚛 Despachadas']].map(([k,v]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-1.5 rounded-lg text-sm font-display font-medium transition-all
              ${tab === k ? 'bg-white text-earth-900 shadow-sm' : 'text-earth-600 hover:text-earth-900'}`}>
            {v}
            {k === 'cajas' && cajasPendientes.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded-full bg-forest-500 text-white text-xs">{cajasPendientes.length}</span>
            )}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Panel izquierdo: lista de cajas ── */}
        <div className="space-y-3">
          {loading ? <PageLoader /> : (
            tab === 'cajas' ? (
              cajasPendientes.length === 0 ? (
                <Card>
                  <EmptyState icon={Box} title="Sin cajas activas"
                    description="Crea una nueva caja para comenzar el empaque."
                    action={<Button variant="primary" size="sm" icon={Plus} onClick={() => setModalCaja(true)}>Nueva caja</Button>}
                  />
                </Card>
              ) : cajasPendientes.map(caja => (
                <Card key={caja.id}
                  onClick={() => { setCajaActiva(caja); setBunchesEnCaja([]) }}
                  className={`cursor-pointer transition-all ${cajaActiva?.id === caja.id ? 'ring-2 ring-forest-500' : ''}`}>
                  <CardBody className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{TIPOS_CAJA[caja.tipo_caja]?.emoji || '📦'}</span>
                        <div>
                          <p className="font-mono text-xs text-earth-500">{caja.codigo}</p>
                          <p className="font-display font-semibold text-earth-900 text-sm">{caja.cliente || `Orden #${caja.orden_id}`}</p>
                          <p className="text-xs text-earth-500">{TIPOS_CAJA[caja.tipo_caja]?.label} · {caja.num_bunches} bunches</p>
                        </div>
                      </div>
                      <Badge variant={ESTADO_CAJA[caja.estado]?.color || 'default'}>
                        {ESTADO_CAJA[caja.estado]?.label || caja.estado}
                      </Badge>
                    </div>

                    {/* Acciones rápidas */}
                    <div className="flex gap-1.5 mt-3">
                      {caja.estado === 'armando' && (
                        <Button variant="secondary" size="sm" className="flex-1 justify-center text-xs"
                          onClick={e => { e.stopPropagation(); marcarLista(caja) }}>
                          Marcar lista
                        </Button>
                      )}
                      {caja.estado === 'lista' && (
                        <Button variant="success" size="sm" icon={Truck} className="flex-1 justify-center text-xs"
                          onClick={e => { e.stopPropagation(); abrirDespacho(caja) }}>
                          Despachar
                        </Button>
                      )}
                    </div>
                  </CardBody>
                </Card>
              ))
            ) : (
              cajasDespachadas.length === 0 ? (
                <Card>
                  <EmptyState icon={Truck} title="Sin despachos" description="Aún no hay cajas despachadas." />
                </Card>
              ) : cajasDespachadas.map(caja => (
                <Card key={caja.id}>
                  <CardBody className="py-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-mono text-xs text-earth-400">{caja.codigo}</p>
                        <p className="font-display font-semibold text-earth-900 text-sm">{caja.cliente}</p>
                        <p className="text-xs text-earth-500 mt-0.5">{caja.num_bunches} bunches · {TIPOS_CAJA[caja.tipo_caja]?.label}</p>
                        {caja.guia_aerea && (
                          <p className="text-xs font-mono text-forest-600 mt-1">✈ {caja.guia_aerea}</p>
                        )}
                        {caja.fecha_despacho && (
                          <p className="text-xs text-earth-400 mt-0.5">
                            {format(new Date(caja.fecha_despacho), "dd MMM yyyy", { locale: es })}
                          </p>
                        )}
                      </div>
                      <Badge variant="green">Despachada</Badge>
                    </div>
                  </CardBody>
                </Card>
              ))
            )
          )}
        </div>

        {/* ── Panel derecho: armar caja activa ── */}
        <div className="lg:col-span-2 space-y-4">
          {!cajaActiva ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Box size={48} className="text-earth-300 mb-4" />
                  <p className="font-display font-semibold text-earth-600 text-lg">Selecciona una caja</p>
                  <p className="text-earth-400 text-sm mt-1">o crea una nueva para comenzar el empaque</p>
                </div>
              </CardBody>
            </Card>
          ) : (
            <>
              {/* Info caja */}
              <Card>
                <CardBody className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{TIPOS_CAJA[cajaActiva.tipo_caja]?.emoji || '📦'}</span>
                    <div>
                      <p className="font-mono text-xs text-earth-400">{cajaActiva.codigo}</p>
                      <p className="font-display font-bold text-earth-900">{TIPOS_CAJA[cajaActiva.tipo_caja]?.label}</p>
                      <p className="text-xs text-earth-500">{cajaActiva.cliente || `Orden #${cajaActiva.orden_id}`}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-center px-4 py-2 rounded-xl bg-forest-50 border border-forest-200">
                      <p className="text-2xl font-display font-bold text-forest-700">{bunchesEnCaja.length}</p>
                      <p className="text-xs text-forest-600 font-display font-medium">Bunches</p>
                    </div>
                    <div className="text-center px-4 py-2 rounded-xl bg-earth-50 border border-earth-200">
                      <p className="text-2xl font-display font-bold text-earth-700">
                        {TIPOS_CAJA[cajaActiva.tipo_caja]?.bunches || '—'}
                      </p>
                      <p className="text-xs text-earth-500 font-display font-medium">Capacidad</p>
                    </div>
                  </div>
                </CardBody>
              </Card>

              {cajaActiva.estado === 'armando' && (
                <>
                  {/* Escaneo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader className="py-3">
                        <h3 className="font-display font-semibold text-earth-900 text-sm flex items-center gap-2">
                          <QrCode size={15}/> Escanear con cámara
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

                    {/* Progreso */}
                    <Card>
                      <CardHeader className="py-3">
                        <h3 className="font-display font-semibold text-earth-900 text-sm">Progreso de llenado</h3>
                      </CardHeader>
                      <CardBody className="space-y-3 pt-0">
                        {/* Barra de progreso */}
                        {(() => {
                          const cap = TIPOS_CAJA[cajaActiva.tipo_caja]?.bunches || 1
                          const pct = Math.min(100, Math.round(bunchesEnCaja.length / cap * 100))
                          return (
                            <>
                              <div className="flex justify-between text-xs font-display font-semibold mb-1">
                                <span className="text-earth-600">{bunchesEnCaja.length} / {cap} bunches</span>
                                <span className={pct >= 100 ? 'text-forest-600' : 'text-amber-600'}>{pct}%</span>
                              </div>
                              <div className="h-3 rounded-full bg-earth-200 overflow-hidden">
                                <div className={`h-full rounded-full transition-all duration-500 ${pct >= 100 ? 'bg-forest-500' : 'bg-amber-400'}`}
                                  style={{ width: `${pct}%` }} />
                              </div>
                              {pct >= 100 && (
                                <p className="text-xs text-forest-600 font-display font-semibold text-center">✓ Caja llena</p>
                              )}
                            </>
                          )
                        })()}

                        {/* Resumen por variedad */}
                        {bunchesEnCaja.length > 0 && (
                          <div className="space-y-1 mt-2">
                            {Object.entries(
                              bunchesEnCaja.reduce((acc, b) => {
                                const k = `${b.variedad}|${b.grado}|${b.longitud}`
                                acc[k] = (acc[k] || 0) + 1
                                return acc
                              }, {})
                            ).map(([key, count]) => {
                              const [variedad, grado, longitud] = key.split('|')
                              return (
                                <div key={key} className="flex justify-between text-xs py-1 border-b border-earth-50 last:border-0">
                                  <span className="text-earth-700 font-display font-medium">{variedad}</span>
                                  <span className="text-earth-500">{grado} {longitud}</span>
                                  <span className="font-display font-bold text-forest-700">{count}</span>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </CardBody>
                    </Card>
                  </div>

                  {/* Botón confirmar */}
                  <Button variant="primary" icon={CheckCircle}
                    className="w-full justify-center py-3 text-base"
                    onClick={confirmarCaja}
                    disabled={bunchesEnCaja.length === 0}>
                    Confirmar caja — {bunchesEnCaja.length} bunches empacados
                  </Button>
                </>
              )}

              {/* Log de bunches en la caja */}
              {bunchesEnCaja.length > 0 && (
                <Card>
                  <CardHeader className="flex items-center justify-between py-3">
                    <h3 className="font-display font-semibold text-earth-900 text-sm">Contenido de la caja</h3>
                    <span className="text-xs text-earth-500">{bunchesEnCaja.length} bunches</span>
                  </CardHeader>
                  <CardBody className="p-0 max-h-64 overflow-y-auto scrollbar-thin">
                    <div className="divide-y divide-earth-50">
                      {bunchesEnCaja.map((b, i) => (
                        <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                          <CheckCircle size={14} className="text-forest-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-display font-medium text-earth-800">
                              {b.variedad} <span className="text-earth-400">·</span> {b.grado} {b.longitud}
                            </p>
                            <p className="text-xs font-mono text-earth-400 truncate">{b.codigo_barras}</p>
                          </div>
                          {cajaActiva.estado === 'armando' && (
                            <button onClick={() => quitarBunch(b.codigo_barras)}
                              className="text-bloom-400 hover:text-bloom-600 text-lg leading-none px-1 transition-colors">
                              ×
                            </button>
                          )}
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

      {/* ══ MODAL NUEVA CAJA ══ */}
      <Modal open={modalCaja} onClose={() => setModalCaja(false)} title="Nueva Caja" size="sm">
        <form onSubmit={handleCrearCaja} className="space-y-4">
          <Select label="Orden de venta *" value={formCaja.orden_id}
            onChange={e => setFormCaja(f => ({ ...f, orden_id: e.target.value }))} required>
            <option value="">Seleccionar orden...</option>
            {ordenes.map(o => (
              <option key={o.id} value={o.id}>{o.numero} — {o.cliente}</option>
            ))}
          </Select>

          <div>
            <p className="text-sm font-display font-medium text-earth-700 mb-2">Tipo de caja *</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(TIPOS_CAJA).map(([k, v]) => (
                <button key={k} type="button"
                  onClick={() => setFormCaja(f => ({ ...f, tipo_caja: k }))}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 text-left transition-all
                    ${formCaja.tipo_caja === k
                      ? 'border-forest-500 bg-forest-50'
                      : 'border-earth-200 hover:border-earth-300'}`}>
                  <span className="text-2xl">{v.emoji}</span>
                  <div>
                    <p className="font-display font-semibold text-earth-900 text-sm">{v.label}</p>
                    <p className="text-xs text-earth-500">~{v.bunches} bunches</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {ordenes.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              ⚠ No hay órdenes en estado "Lista" para esta finca. Completa el picking primero.
            </div>
          )}

          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalCaja(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center" disabled={!formCaja.orden_id}>Crear caja</Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL DESPACHO ══ */}
      <Modal open={modalDespacho} onClose={() => setModalDespacho(false)} title="Despachar Caja" size="sm">
        {cajaDespacho && (
          <form onSubmit={handleDespachar} className="space-y-4">
            <div className="p-3 rounded-xl bg-forest-50 border border-forest-200">
              <p className="font-mono text-xs text-forest-600">{cajaDespacho.codigo}</p>
              <p className="font-display font-semibold text-forest-900">{cajaDespacho.cliente}</p>
              <p className="text-xs text-forest-700">{cajaDespacho.num_bunches} bunches · {TIPOS_CAJA[cajaDespacho.tipo_caja]?.label}</p>
            </div>

            <Input
              label="Guía aérea / Número de tracking"
              placeholder="Ej: 020-12345678"
              value={formDespacho.guia_aerea}
              onChange={e => setFormDespacho(f => ({ ...f, guia_aerea: e.target.value }))}
            />

            <Input
              label="Fecha de despacho *"
              type="date"
              value={formDespacho.fecha_despacho}
              onChange={e => setFormDespacho(f => ({ ...f, fecha_despacho: e.target.value }))}
              required
            />

            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalDespacho(false)}>Cancelar</Button>
              <Button type="submit" variant="primary" icon={Truck} className="flex-1 justify-center">Confirmar despacho</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
