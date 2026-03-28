import { useEffect, useState } from 'react'
import { Plus, Leaf, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'
import { format, addDays } from 'date-fns'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardHeader, CardBody, Modal, Input, Select, PageLoader, EmptyState } from '../../components/ui'

export default function Pinches() {
  const { user } = useAuthStore()
  const [pinches,    setPinches]    = useState([])
  const [proyeccion, setProyeccion] = useState([])
  const [fincas,     setFincas]     = useState([])
  const [bloques,    setBloques]    = useState([])
  const [camas,      setCamas]      = useState([])
  const [variedades, setVariedades] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [fincaId,    setFincaId]    = useState(user?.fincas?.[0] || '')
  const [modalOpen,  setModalOpen]  = useState(false)
  const [tab,        setTab]        = useState('pinches')

  const hoy = format(new Date(), 'yyyy-MM-dd')

  const [form, setForm] = useState({
    cama_id: '', variedad_id: '', fecha_pinch: hoy,
    num_tallos_esperados: '', observaciones: '',
  })

  const load = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const [p, pr] = await Promise.all([
        api.get(`/produccion/pinches?finca_id=${fincaId}`),
        api.get(`/produccion/proyeccion-cosecha?finca_id=${fincaId}&dias=21`),
      ])
      setPinches(p.data)
      setProyeccion(pr.data)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
    api.get('/catalogo/variedades').then(r => setVariedades(r.data))
  }, [])

  useEffect(() => { load() }, [fincaId])

  useEffect(() => {
    if (!fincaId) return
    api.get(`/fincas/${fincaId}/bloques`).then(r => setBloques(r.data))
  }, [fincaId])

  const onBloqueChange = async bloqueId => {
    const { data } = await api.get(`/bloques/${bloqueId}/camas`)
    setCamas(data)
  }

  // Calcular fecha esperada al seleccionar variedad
  const onVariedadChange = variedadId => {
    const v = variedades.find(v => String(v.id) === String(variedadId))
    setForm(f => ({ ...f, variedad_id: variedadId }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    const t = toast.loading('Registrando pinch...')
    try {
      const { data } = await api.post('/produccion/pinches', form)
      toast.dismiss(t)
      toast.success(`Pinch registrado — cosecha esperada: ${data.fecha_esperada_corte}`)
      setModalOpen(false)
      setForm(f => ({ ...f, cama_id: '', num_tallos_esperados: '' }))
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al registrar pinch')
    }
  }

  // Agrupar proyección por fecha
  const proyPorFecha = proyeccion.reduce((acc, p) => {
    const key = p.fecha_esperada_corte
    if (!acc[key]) acc[key] = []
    acc[key].push(p)
    return acc
  }, {})

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Pinches y Proyección</h1>
          <p className="text-earth-500 text-sm font-body">Control del ciclo de producción</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>Registrar pinch</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-earth-100 rounded-xl w-fit">
        {[['pinches','Pinches'],['proyeccion','Proyección 21 días']].map(([k,v]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-1.5 rounded-lg text-sm font-display font-medium transition-all
              ${tab === k ? 'bg-white text-earth-900 shadow-sm' : 'text-earth-600 hover:text-earth-900'}`}>
            {v}
          </button>
        ))}
      </div>

      {tab === 'pinches' && (
        <Card>
          {loading ? <PageLoader /> : pinches.length === 0 ? (
            <EmptyState icon={Leaf} title="Sin pinches" description="Registra el primer pinch para comenzar el seguimiento." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-earth-100">
                    {['Fecha pinch','Bloque','Cama','Variedad','Fecha esperada corte','Días restantes','Tallos esperados'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-earth-50">
                  {pinches.map(p => (
                    <tr key={p.id} className="hover:bg-earth-50/50">
                      <td className="px-4 py-3 text-earth-700">{p.fecha_pinch}</td>
                      <td className="px-4 py-3 text-earth-700">{p.bloque}</td>
                      <td className="px-4 py-3 font-mono text-xs text-earth-600">{p.cama}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color_principal || '#aaa' }} />
                          <span className="font-display font-medium text-earth-800">{p.variedad}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-earth-700">{p.fecha_esperada_corte}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-display font-bold
                          ${p.dias_restantes <= 0 ? 'bg-bloom-100 text-bloom-700' :
                            p.dias_restantes <= 5 ? 'bg-amber-100 text-amber-700' :
                            'bg-forest-100 text-forest-700'}`}>
                          {p.dias_restantes <= 0 ? 'Listo' : `${p.dias_restantes} días`}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-display font-semibold text-earth-800">{p.num_tallos_esperados || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'proyeccion' && (
        <div className="space-y-3">
          {loading ? <PageLoader /> : Object.keys(proyPorFecha).length === 0 ? (
            <Card>
              <EmptyState icon={Calendar} title="Sin proyecciones" description="No hay cosechas proyectadas para los próximos 21 días." />
            </Card>
          ) : (
            Object.entries(proyPorFecha).map(([fecha, items]) => {
              const diasRest = items[0]?.dias_restantes ?? 0
              return (
                <Card key={fecha}>
                  <CardHeader className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${diasRest <= 0 ? 'bg-bloom-500' : diasRest <= 3 ? 'bg-amber-500' : 'bg-forest-400'}`} />
                      <span className="font-display font-semibold text-earth-900">{fecha}</span>
                      <span className={`text-xs font-display font-semibold px-2 py-0.5 rounded-full
                        ${diasRest <= 0 ? 'bg-bloom-100 text-bloom-700' : diasRest <= 3 ? 'bg-amber-100 text-amber-700' : 'bg-forest-100 text-forest-700'}`}>
                        {diasRest <= 0 ? 'Hoy' : `En ${diasRest} días`}
                      </span>
                    </div>
                    <span className="text-xs text-earth-500">{items.length} camas</span>
                  </CardHeader>
                  <CardBody className="py-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {items.map(item => (
                        <div key={item.id} className="flex items-center gap-2 p-2 rounded-lg bg-earth-50">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color_principal || '#aaa' }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-display font-medium text-earth-800 truncate">{item.variedad}</p>
                            <p className="text-xs text-earth-500">{item.bloque} — {item.cama}</p>
                          </div>
                          {item.num_tallos_esperados && (
                            <span className="text-xs font-display font-bold text-forest-700 shrink-0">~{item.num_tallos_esperados}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Modal registrar pinch */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar Pinch">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select label="Bloque" onChange={e => onBloqueChange(e.target.value)} required>
            <option value="">Seleccionar bloque...</option>
            {bloques.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </Select>
          <Select label="Cama" value={form.cama_id} onChange={e => setForm(f => ({ ...f, cama_id: e.target.value }))} required>
            <option value="">Seleccionar cama...</option>
            {camas.map(c => <option key={c.id} value={c.id}>{c.codigo} {c.variedad ? `— ${c.variedad}` : ''}</option>)}
          </Select>
          <Select label="Variedad" value={form.variedad_id} onChange={e => onVariedadChange(e.target.value)} required>
            <option value="">Seleccionar variedad...</option>
            {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre} ({v.dias_al_corte} días)</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Fecha del pinch" type="date" value={form.fecha_pinch} onChange={e => setForm(f => ({ ...f, fecha_pinch: e.target.value }))} required />
            <Input label="Tallos esperados" type="number" min="1" value={form.num_tallos_esperados} onChange={e => setForm(f => ({ ...f, num_tallos_esperados: e.target.value }))} />
          </div>
          <Input label="Observaciones" value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} />
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Registrar pinch</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
