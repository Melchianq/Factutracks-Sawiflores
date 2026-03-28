import { useEffect, useState } from 'react'
import { format, addDays } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  CreditCard, CheckCircle, AlertTriangle, XCircle, Clock,
  Plus, ChevronRight, Building2, DollarSign, UserPlus, Power
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/client'
import { Button, Card, CardHeader, CardBody, Modal,
         Input, Badge, PageLoader, EmptyState } from '../components/ui'

const PRECIO = 49       // USD por mes — un solo valor
const DIAS   = 30       // días que da cada pago

const ESTADO_CFG = {
  activa:     { label: 'Activa',     color: 'green',   icon: CheckCircle   },
  trial:      { label: 'Trial',      color: 'blue',    icon: Clock         },
  pendiente:  { label: 'Pendiente',  color: 'purple',  icon: Clock         },
  vencida:    { label: 'Vencida',    color: 'red',     icon: AlertTriangle },
  suspendida: { label: 'Suspendida', color: 'amber',   icon: AlertTriangle },
  cancelada:  { label: 'Cancelada',  color: 'red',     icon: XCircle       },
}

function EstadoBadge({ estado }) {
  const cfg = ESTADO_CFG[estado] || ESTADO_CFG.vencida
  return <Badge variant={cfg.color}>{cfg.label}</Badge>
}

export default function Suscripciones() {
  const [empresas,    setEmpresas]    = useState([])
  const [loading,     setLoading]     = useState(true)
  const [selected,    setSelected]    = useState(null)
  const [detalle,     setDetalle]     = useState(null)
  const [loadingDet,  setLoadingDet]  = useState(false)

  // Modales
  const [modalPago,    setModalPago]    = useState(false)
  const [modalEmpresa, setModalEmpresa] = useState(false)
  const [modalSusp,    setModalSusp]    = useState(false)

  // Formulario pago
  const [formPago, setFormPago] = useState({
    empresa_id:  '',
    fecha_pago:  format(new Date(), 'yyyy-MM-dd'),
    metodo_pago: '',
    referencia:  '',
    notas:       '',
  })

  // Formulario nueva empresa
  const [formEmp, setFormEmp] = useState({
    nombre: '', pais: 'Ecuador', ciudad: '',
    email: '', telefono: '', dias_trial: '30',
  })

  // Formulario suspender
  const [formSusp, setFormSusp] = useState({ estado: 'suspendida', nota: '' })

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/suscripcion/empresas')
      setEmpresas(data)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const verDetalle = async emp => {
    setSelected(emp)
    setLoadingDet(true)
    try {
      const { data } = await api.get(`/suscripcion/empresas/${emp.id}`)
      setDetalle(data)
    } finally { setLoadingDet(false) }
  }

  // ── Registrar pago ────────────────────────────────────
  const handlePago = async e => {
    e.preventDefault()
    const t = toast.loading('Registrando pago...')
    try {
      const { data } = await api.post('/suscripcion/pagos', formPago)
      toast.dismiss(t)
      toast.success(data.message)
      setModalPago(false)
      await load()
      if (selected?.id === parseInt(formPago.empresa_id)) {
        verDetalle(selected)
      }
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al registrar pago')
    }
  }

  // ── Crear empresa ─────────────────────────────────────
  const handleEmpresa = async e => {
    e.preventDefault()
    const t = toast.loading('Creando empresa...')
    try {
      const { data } = await api.post('/suscripcion/empresas', formEmp)
      toast.dismiss(t)
      toast.success(data.message)
      setModalEmpresa(false)
      setFormEmp({ nombre:'', pais:'Ecuador', ciudad:'', email:'', telefono:'', dias_trial:'30' })
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error')
    }
  }

  // ── Suspender / reactivar ─────────────────────────────
  const handleEstado = async e => {
    e.preventDefault()
    const t = toast.loading('Actualizando...')
    try {
      await api.put(`/suscripcion/empresas/${selected.id}/estado`, formSusp)
      toast.dismiss(t)
      toast.success('Estado actualizado')
      setModalSusp(false)
      await load()
      verDetalle({ ...selected })
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error')
    }
  }

  // Resumen
  const porEstado = empresas.reduce((acc, e) => {
    acc[e.suscripcion_estado] = (acc[e.suscripcion_estado] || 0) + 1
    return acc
  }, {})

  const vencenProximo = empresas.filter(e =>
    e.suscripcion_estado === 'activa' && e.dias_restantes !== null && e.dias_restantes <= 7
  ).length

  const setP = f => e => setFormPago(p => ({ ...p, [f]: e.target.value }))
  const setEF = f => e => setFormEmp(p => ({ ...p, [f]: e.target.value }))

  return (
    <div className="space-y-6 fade-in max-w-6xl">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Suscripciones</h1>
          <p className="text-earth-500 text-sm font-body">
            Control de acceso · <span className="font-display font-bold text-forest-700">${PRECIO} USD / {DIAS} días</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={UserPlus} onClick={() => setModalEmpresa(true)}>
            Nueva empresa
          </Button>
          <Button variant="primary" icon={CreditCard}
            onClick={() => { setFormPago(f => ({ ...f, empresa_id: selected ? String(selected.id) : '' })); setModalPago(true) }}>
            Registrar pago
          </Button>
        </div>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Activas',    value: (porEstado.activa||0)+(porEstado.trial||0), color: 'bg-forest-50 text-forest-700 border-forest-200' },
          { label: '⏳ Pendientes', value: porEstado.pendiente||0, color: porEstado.pendiente > 0 ? 'bg-purple-50 text-purple-700 border-purple-300' : 'bg-earth-50 text-earth-500 border-earth-200' },
          { label: 'Vencidas',   value: porEstado.vencida||0,  color: (porEstado.vencida||0) > 0 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-earth-50 text-earth-500 border-earth-200' },
          { label: '⚠ Vencen 7d', value: vencenProximo, color: vencenProximo > 0 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-earth-50 text-earth-500 border-earth-200' },
        ].map(s => (
          <div key={s.label} className={`p-3 rounded-xl border text-center ${s.color}`}>
            <p className="text-2xl font-display font-bold">{s.value}</p>
            <p className="text-xs font-body mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Lista de empresas ── */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900">
              Empresas ({empresas.length})
            </h3>
          </CardHeader>
          <CardBody className="p-0">
            {loading ? <PageLoader /> : empresas.length === 0 ? (
              <EmptyState icon={Building2} title="Sin empresas"
                description="Crea la primera empresa cliente."
                action={<Button variant="primary" size="sm" icon={UserPlus} onClick={() => setModalEmpresa(true)}>Nueva empresa</Button>}
              />
            ) : (
              <div className="divide-y divide-earth-50 max-h-[500px] overflow-y-auto scrollbar-thin">
                {empresas.map(emp => {
                  const urgente = emp.dias_restantes !== null && emp.dias_restantes <= 7 && emp.suscripcion_estado === 'activa'
                  const cfg = ESTADO_CFG[emp.suscripcion_estado] || ESTADO_CFG.vencida
                  const Icon = cfg.icon
                  return (
                    <button key={emp.id} onClick={() => verDetalle(emp)}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-earth-50 transition-colors
                        ${selected?.id === emp.id ? 'bg-forest-50' : ''}`}
                      style={selected?.id === emp.id ? { borderLeft: '3px solid #2d855a' } : {}}>
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        emp.suscripcion_estado === 'activa'  ? 'bg-forest-100' :
                        emp.suscripcion_estado === 'trial'   ? 'bg-blue-100'   :
                        emp.suscripcion_estado === 'vencida' ? 'bg-red-100'    : 'bg-amber-100'
                      }`}>
                        <Icon size={16} className={cfg.color === 'green' ? 'text-forest-600' : cfg.color === 'blue' ? 'text-blue-600' : cfg.color === 'red' ? 'text-red-500' : 'text-amber-600'} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-display font-semibold text-earth-900 text-sm truncate">{emp.nombre}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <EstadoBadge estado={emp.suscripcion_estado} />
                          {emp.dias_restantes !== null && !['vencida','cancelada'].includes(emp.suscripcion_estado) && (
                            <span className={`text-xs font-display font-semibold ${urgente ? 'text-amber-600' : 'text-earth-400'}`}>
                              {urgente && '⚠ '}{emp.dias_restantes <= 0 ? 'Vence hoy' : `${emp.dias_restantes}d`}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-xs text-earth-400">
                        <p>{emp.total_usuarios} usuarios</p>
                        <p>{emp.total_fincas} fincas</p>
                      </div>
                      <ChevronRight size={14} className="text-earth-300 shrink-0" />
                    </button>
                  )
                })}
              </div>
            )}
          </CardBody>
        </Card>

        {/* ── Detalle ── */}
        <div className="space-y-4">
          {!selected ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <CreditCard size={40} className="text-earth-300 mb-3" />
                  <p className="font-display font-semibold text-earth-500">Selecciona una empresa</p>
                </div>
              </CardBody>
            </Card>
          ) : loadingDet ? <Card><PageLoader /></Card> : detalle && (
            <>
              <Card className={detalle.empresa.suscripcion_estado === 'vencida' ? 'border-2 border-red-300' : detalle.empresa.suscripcion_estado === 'activa' ? 'border-2 border-forest-200' : ''}>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-bold text-earth-900">{detalle.empresa.nombre}</h3>
                    <p className="text-xs text-earth-500">{detalle.empresa.pais}</p>
                  </div>
                  <div className="flex gap-2">
                    {/* Activar trial para pendientes */}
                    {detalle.empresa.suscripcion_estado === 'pendiente' && (
                      <Button variant="primary" size="sm" icon={Clock}
                        onClick={async () => {
                          const t = toast.loading('Activando trial...')
                          try {
                            const hasta = new Date()
                            hasta.setDate(hasta.getDate() + 30)
                            await api.put(`/suscripcion/empresas/${detalle.empresa.id}/estado`, {
                              estado: 'trial',
                              nota: 'Trial de 30 días activado'
                            })
                            // Actualizar fecha vencimiento
                            await api.put(`/suscripcion/empresas/${detalle.empresa.id}/estado`, {
                              estado: 'trial',
                              vence: hasta.toISOString().split('T')[0],
                              nota: null
                            })
                            toast.dismiss(t)
                            toast.success('Trial activado por 30 días')
                            await load(); verDetalle(selected)
                          } catch { toast.dismiss(t); toast.error('Error') }
                        }}>
                        Activar trial 30d
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" icon={Power}
                      onClick={() => {
                        const esActiva = ['activa','trial'].includes(detalle.empresa.suscripcion_estado)
                        setFormSusp({
                          estado: esActiva ? 'suspendida' : 'activa',
                          nota: ''
                        })
                        setModalSusp(true)
                      }}>
                      {['activa','trial'].includes(detalle.empresa.suscripcion_estado) ? 'Suspender' : 'Reactivar'}
                    </Button>
                    <Button variant="primary" size="sm" icon={CreditCard}
                      onClick={() => { setFormPago(f => ({ ...f, empresa_id: String(detalle.empresa.id) })); setModalPago(true) }}>
                      Pago +{DIAS}d
                    </Button>
                  </div>
                </CardHeader>
                <CardBody>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ['Estado',     <EstadoBadge estado={detalle.empresa.suscripcion_estado} />],
                      ['Vence',      detalle.empresa.suscripcion_vence?.split('T')[0] || '—'],
                      ['Días rest.', detalle.empresa.dias_restantes !== null ? `${detalle.empresa.dias_restantes}d` : '—'],
                      ['Último pago',detalle.pagos[0]?.fecha_pago || 'Sin pagos'],
                    ].map(([k, v]) => (
                      <div key={k} className="p-2.5 rounded-xl bg-earth-50 text-sm">
                        <p className="text-xs text-earth-500 font-display font-medium">{k}</p>
                        <div className="font-display font-semibold text-earth-900 mt-0.5">{v}</div>
                      </div>
                    ))}
                  </div>
                  {detalle.empresa.suscripcion_nota && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      📝 {detalle.empresa.suscripcion_nota}
                    </div>
                  )}
                </CardBody>
              </Card>

              {/* Historial */}
              <Card>
                <CardHeader>
                  <h3 className="font-display font-semibold text-earth-900">Historial de pagos</h3>
                </CardHeader>
                <CardBody className="p-0">
                  {detalle.pagos.length === 0 ? (
                    <p className="text-center py-8 text-earth-400 text-sm">Sin pagos registrados</p>
                  ) : (
                    <div className="divide-y divide-earth-50 max-h-56 overflow-y-auto scrollbar-thin">
                      {detalle.pagos.map(p => (
                        <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                          <div className="w-8 h-8 rounded-lg bg-forest-50 flex items-center justify-center shrink-0">
                            <DollarSign size={14} className="text-forest-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-display font-semibold text-earth-900">
                              ${parseFloat(p.monto).toFixed(2)} USD
                            </p>
                            <p className="text-xs text-earth-500">
                              {p.periodo_desde} → {p.periodo_hasta}
                              {p.referencia ? ` · Ref: ${p.referencia}` : ''}
                              {p.metodo_pago ? ` · ${p.metodo_pago}` : ''}
                            </p>
                          </div>
                          <p className="text-xs text-earth-400 shrink-0">{p.fecha_pago}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* ══ MODAL REGISTRAR PAGO ══ */}
      <Modal open={modalPago} onClose={() => setModalPago(false)} title="Registrar Pago" size="sm">
        <form onSubmit={handlePago} className="space-y-4">
          <div className="p-3 rounded-xl bg-forest-50 border border-forest-200 text-center">
            <p className="text-2xl font-display font-bold text-forest-700">${PRECIO} USD</p>
            <p className="text-xs text-forest-600 font-body">Activa la suscripción por {DIAS} días</p>
          </div>

          <div>
            <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Empresa *</label>
            <select value={formPago.empresa_id} onChange={setP('empresa_id')} required
              className="w-full px-3.5 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white focus:outline-none focus:ring-2 focus:ring-forest-500">
              <option value="">Seleccionar empresa...</option>
              {empresas.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </div>

          <Input label="Fecha del pago *" type="date" value={formPago.fecha_pago} onChange={setP('fecha_pago')} required />

          <div className="grid grid-cols-2 gap-3">
            <Input label="Método" placeholder="Transferencia, PayPal..." value={formPago.metodo_pago} onChange={setP('metodo_pago')} />
            <Input label="Referencia" placeholder="N° transacción..." value={formPago.referencia} onChange={setP('referencia')} />
          </div>

          <Input label="Notas" value={formPago.notas} onChange={setP('notas')} placeholder="Opcional..." />

          {formPago.empresa_id && formPago.fecha_pago && (
            <div className="p-3 rounded-xl bg-forest-50 border border-forest-200 text-xs text-forest-700">
              ✅ Suscripción activa hasta: <strong>
                {format(addDays(new Date(formPago.fecha_pago), DIAS), "dd 'de' MMMM yyyy", { locale: es })}
              </strong>
            </div>
          )}

          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalPago(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" icon={CreditCard} className="flex-1 justify-center">Confirmar pago</Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL NUEVA EMPRESA ══ */}
      <Modal open={modalEmpresa} onClose={() => setModalEmpresa(false)} title="Nueva Empresa Cliente" size="sm">
        <form onSubmit={handleEmpresa} className="space-y-4">
          <Input label="Nombre *" value={formEmp.nombre} onChange={setEF('nombre')} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="País" value={formEmp.pais} onChange={setEF('pais')} />
            <Input label="Ciudad" value={formEmp.ciudad} onChange={setEF('ciudad')} />
            <Input label="Email" type="email" value={formEmp.email} onChange={setEF('email')} />
            <Input label="Teléfono" value={formEmp.telefono} onChange={setEF('telefono')} />
          </div>
          <div>
            <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Días de trial</label>
            <div className="flex gap-2">
              {['15','30','60'].map(d => (
                <button key={d} type="button"
                  onClick={() => setFormEmp(f => ({ ...f, dias_trial: d }))}
                  className={`flex-1 py-2 rounded-xl border-2 text-sm font-display font-bold transition-all
                    ${formEmp.dias_trial === d ? 'border-forest-500 bg-forest-50 text-forest-700' : 'border-earth-200 text-earth-600 hover:border-earth-300'}`}>
                  {d} días
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalEmpresa(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" icon={UserPlus} className="flex-1 justify-center">Crear empresa</Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL SUSPENDER/REACTIVAR ══ */}
      <Modal open={modalSusp} onClose={() => setModalSusp(false)}
        title={formSusp.estado === 'suspendida' ? `Suspender — ${selected?.nombre}` : `Reactivar — ${selected?.nombre}`}
        size="sm">
        <form onSubmit={handleEstado} className="space-y-4">
          <div className={`p-3 rounded-xl border text-sm ${
            formSusp.estado === 'suspendida'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-forest-50 border-forest-200 text-forest-800'
          }`}>
            {formSusp.estado === 'suspendida'
              ? '⚠ El cliente no podrá iniciar sesión hasta que sea reactivado.'
              : '✅ El cliente recuperará acceso inmediatamente.'}
          </div>
          <div>
            <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Motivo (opcional)</label>
            <textarea value={formSusp.nota} onChange={e => setFormSusp(f => ({ ...f, nota: e.target.value }))}
              rows={2} placeholder="Ej: Pago pendiente, acuerdo especial..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent resize-none" />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalSusp(false)}>Cancelar</Button>
            <Button type="submit"
              variant={formSusp.estado === 'suspendida' ? 'danger' : 'primary'}
              icon={Power} className="flex-1 justify-center">
              {formSusp.estado === 'suspendida' ? 'Suspender' : 'Reactivar'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
