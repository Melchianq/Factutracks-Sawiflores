import { useEffect, useState } from 'react'
import { Plus, Search, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardBody, CardHeader, StateBadge, Modal,
         Input, Select, PageLoader, EmptyState } from '../../components/ui'

export default function Ordenes() {
  const { user } = useAuthStore()
  const [ordenes,    setOrdenes]    = useState([])
  const [clientes,   setClientes]   = useState([])
  const [fincas,     setFincas]     = useState([])
  const [variedades, setVariedades] = useState([])
  const [grados,     setGrados]     = useState([])
  const [longitudes, setLongitudes] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [modalOpen,  setModalOpen]  = useState(false)
  const [filtroEstado, setFiltroEstado] = useState('')

  const [form, setForm] = useState({
    finca_id: user?.fincas?.[0] || '',
    cliente_id: '', canal: 'broker', fecha_orden: format(new Date(), 'yyyy-MM-dd'),
    fecha_entrega: '', notas: '',
    items: [{ variedad_id: '', grado_id: '', longitud_id: '', tallos_pedidos: 250, precio_unitario: '' }],
  })

  const load = async () => {
    setLoading(true)
    try {
      const params = filtroEstado ? `?estado=${filtroEstado}` : ''
      const { data } = await api.get(`/ventas/ordenes${params}`)
      setOrdenes(data)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    api.get('/fincas').then(r => setFincas(r.data))
    api.get('/ventas/clientes').then(r => setClientes(r.data))
    api.get('/catalogo/variedades').then(r => setVariedades(r.data))
    api.get('/catalogo/grados').then(r => setGrados(r.data))
    api.get('/catalogo/longitudes').then(r => setLongitudes(r.data))
  }, [filtroEstado])

  const addItem = () => setForm(f => ({
    ...f, items: [...f.items, { variedad_id:'', grado_id:'', longitud_id:'', tallos_pedidos:250, precio_unitario:'' }]
  }))

  const setItem = (i, field, val) => setForm(f => {
    const items = [...f.items]
    items[i] = { ...items[i], [field]: val }
    return { ...f, items }
  })

  const removeItem = i => setForm(f => ({ ...f, items: f.items.filter((_,idx) => idx !== i) }))

  const handleSubmit = async e => {
    e.preventDefault()
    const t = toast.loading('Creando orden...')
    try {
      const { data } = await api.post('/ventas/ordenes', form)
      toast.dismiss(t)
      toast.success(`Orden ${data.numero} creada`)
      setModalOpen(false)
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al crear orden')
    }
  }

  const total = form.items.reduce((s, i) => s + (parseFloat(i.precio_unitario)||0) * (parseInt(i.tallos_pedidos)||0), 0)

  const canales = { broker:'Broker', exportadora:'Exportadora', mercado_local:'Mercado local', online:'Online', floreria:'Floristería', otro:'Otro' }

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Órdenes de Venta</h1>
          <p className="text-earth-500 text-sm font-body">Gestión multi-canal</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>Nueva orden</Button>
      </div>

      {/* Filtro de estado */}
      <div className="flex gap-2 flex-wrap">
        {[['','Todas'],['confirmada','Confirmadas'],['en_picking','En picking'],['lista','Listas'],['despachada','Despachadas']].map(([v,l]) => (
          <button key={v} onClick={() => setFiltroEstado(v)}
            className={`px-4 py-1.5 rounded-full text-xs font-display font-semibold transition-all border
              ${filtroEstado === v ? 'bg-forest-600 text-white border-forest-600' : 'bg-white text-earth-600 border-earth-200 hover:border-forest-400'}`}>
            {l}
          </button>
        ))}
      </div>

      <Card>
        {loading ? <PageLoader /> : ordenes.length === 0 ? (
          <EmptyState icon={FileText} title="Sin órdenes" description="Aún no hay órdenes de venta registradas." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Número','Cliente','Canal','Fecha','Entrega','Total','Estado'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {ordenes.map(o => (
                  <tr key={o.id} className="hover:bg-earth-50/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-earth-600">{o.numero}</td>
                    <td className="px-4 py-3 font-display font-medium text-earth-800">{o.cliente}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-earth-100 text-earth-700 text-xs font-display font-semibold capitalize">
                        {canales[o.canal] || o.canal}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-earth-600">{o.fecha_orden}</td>
                    <td className="px-4 py-3 text-earth-600">{o.fecha_entrega || '—'}</td>
                    <td className="px-4 py-3 font-display font-bold text-earth-900">
                      ${parseFloat(o.total).toLocaleString('en-US', {minimumFractionDigits:2})}
                    </td>
                    <td className="px-4 py-3"><StateBadge state={o.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal nueva orden */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva Orden de Venta" size="xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Select label="Finca" value={form.finca_id} onChange={e => setForm(f=>({...f,finca_id:e.target.value}))} required>
              <option value="">Seleccionar...</option>
              {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </Select>
            <Select label="Cliente" value={form.cliente_id} onChange={e => setForm(f=>({...f,cliente_id:e.target.value}))} required>
              <option value="">Seleccionar...</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </Select>
            <Select label="Canal de venta" value={form.canal} onChange={e => setForm(f=>({...f,canal:e.target.value}))}>
              {Object.entries(canales).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Input label="Fecha de orden" type="date" value={form.fecha_orden} onChange={e => setForm(f=>({...f,fecha_orden:e.target.value}))} required />
            <Input label="Fecha de entrega" type="date" value={form.fecha_entrega} onChange={e => setForm(f=>({...f,fecha_entrega:e.target.value}))} />
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="font-display font-semibold text-earth-800 text-sm">Productos</p>
              <Button type="button" variant="ghost" size="sm" icon={Plus} onClick={addItem}>Agregar ítem</Button>
            </div>
            <div className="space-y-3">
              {form.items.map((item, i) => (
                <div key={i} className="grid grid-cols-5 gap-2 p-3 rounded-xl bg-earth-50 border border-earth-200">
                  <Select value={item.variedad_id} onChange={e => setItem(i,'variedad_id',e.target.value)} required>
                    <option value="">Variedad...</option>
                    {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
                  </Select>
                  <Select value={item.grado_id} onChange={e => setItem(i,'grado_id',e.target.value)} required>
                    <option value="">Grado...</option>
                    {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                  </Select>
                  <Select value={item.longitud_id} onChange={e => setItem(i,'longitud_id',e.target.value)} required>
                    <option value="">Long...</option>
                    {longitudes.map(l => <option key={l.id} value={l.id}>{l.etiqueta}</option>)}
                  </Select>
                  <Input type="number" placeholder="Tallos" value={item.tallos_pedidos} onChange={e => setItem(i,'tallos_pedidos',e.target.value)} required />
                  <div className="flex gap-1">
                    <Input type="number" step="0.01" placeholder="Precio" value={item.precio_unitario} onChange={e => setItem(i,'precio_unitario',e.target.value)} required className="flex-1" />
                    {form.items.length > 1 && (
                      <button type="button" onClick={() => removeItem(i)} className="px-2 text-bloom-500 hover:text-bloom-700 text-lg">×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end mt-2">
              <p className="text-sm font-display font-bold text-earth-900">
                Total: <span className="text-forest-700">${total.toLocaleString('en-US',{minimumFractionDigits:2})}</span>
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Crear orden</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
