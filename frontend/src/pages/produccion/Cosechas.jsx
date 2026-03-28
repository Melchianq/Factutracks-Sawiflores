// ──────────────────────────────────────────────
//  COSECHAS
// ──────────────────────────────────────────────
import { useEffect, useState } from 'react'
import { Plus, Scissors } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardHeader, CardBody, Modal, Input, Select, PageLoader, EmptyState } from '../../components/ui'

export function Cosechas() {
  const { user } = useAuthStore()
  const [cosechas,   setCosechas]   = useState([])
  const [fincas,     setFincas]     = useState([])
  const [bloques,    setBloques]    = useState([])
  const [camas,      setCamas]      = useState([])
  const [variedades, setVariedades] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [fincaId,    setFincaId]    = useState(user?.fincas?.[0] || '')
  const [modalOpen,  setModalOpen]  = useState(false)
  const [resumen,    setResumen]    = useState([])

  const hoy = format(new Date(), 'yyyy-MM-dd')

  const [form, setForm] = useState({
    cama_id: '', variedad_id: '', fecha_cosecha: hoy,
    tallos_cosechados: '', tallos_descartados: 0, motivo_descarte: '',
  })

  const load = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const [c, r] = await Promise.all([
        api.get(`/produccion/cosechas?finca_id=${fincaId}&fecha_desde=${format(new Date(Date.now()-7*86400000),'yyyy-MM-dd')}&fecha_hasta=${hoy}`),
        api.get(`/produccion/cosechas/resumen-dia?finca_id=${fincaId}&fecha=${hoy}`),
      ])
      setCosechas(c.data)
      setResumen(r.data)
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

  const handleSubmit = async e => {
    e.preventDefault()
    const t = toast.loading('Registrando cosecha...')
    try {
      await api.post('/produccion/cosechas', form)
      toast.dismiss(t)
      toast.success('Cosecha registrada')
      setModalOpen(false)
      setForm(f => ({ ...f, cama_id:'', tallos_cosechados:'', tallos_descartados:0 }))
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al registrar')
    }
  }

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Cosechas</h1>
          <p className="text-earth-500 text-sm font-body">Registro diario de corte</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>Registrar cosecha</Button>
        </div>
      </div>

      {/* Resumen del día */}
      {resumen.length > 0 && (
        <Card>
          <CardHeader><h3 className="font-display font-semibold text-earth-900">Resumen de hoy</h3></CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Variedad','Tallos cosechados','Descartados','% Merma','Camas'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {resumen.map((r, i) => (
                  <tr key={i} className="hover:bg-earth-50/50">
                    <td className="px-4 py-3 font-display font-semibold text-earth-900">{r.variedad}</td>
                    <td className="px-4 py-3 font-display font-bold text-forest-700">{r.total_tallos?.toLocaleString()}</td>
                    <td className="px-4 py-3 text-earth-600">{r.total_descartados}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${parseFloat(r.pct_merma||0) > 5 ? 'text-bloom-600' : 'text-earth-600'}`}>
                        {parseFloat(r.pct_merma||0).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-earth-600">{r.camas_cosechadas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Lista de cosechas */}
      <Card>
        <CardHeader><h3 className="font-display font-semibold text-earth-900">Últimos 7 días</h3></CardHeader>
        {loading ? <PageLoader /> : cosechas.length === 0 ? (
          <EmptyState icon={Scissors} title="Sin registros" description="No hay cosechas registradas aún." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Fecha','Bloque','Cama','Variedad','Cosechados','Descartados','Registrado por'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {cosechas.map(c => (
                  <tr key={c.id} className="hover:bg-earth-50/50">
                    <td className="px-4 py-3 font-body text-earth-700">{c.fecha_cosecha}</td>
                    <td className="px-4 py-3 text-earth-700">{c.bloque}</td>
                    <td className="px-4 py-3 font-mono text-xs text-earth-600">{c.cama}</td>
                    <td className="px-4 py-3 font-display font-medium text-earth-800">{c.variedad}</td>
                    <td className="px-4 py-3 font-display font-bold text-forest-700">{c.tallos_cosechados}</td>
                    <td className="px-4 py-3 text-earth-600">{c.tallos_descartados}</td>
                    <td className="px-4 py-3 text-earth-500 text-xs">{c.usuario_nombre}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar Cosecha">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select label="Bloque" onChange={e => onBloqueChange(e.target.value)} required>
            <option value="">Seleccionar bloque...</option>
            {bloques.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </Select>
          <Select label="Cama" value={form.cama_id} onChange={e => setForm(f=>({...f,cama_id:e.target.value}))} required>
            <option value="">Seleccionar cama...</option>
            {camas.map(c => <option key={c.id} value={c.id}>{c.codigo} {c.variedad ? `— ${c.variedad}` : ''}</option>)}
          </Select>
          <Select label="Variedad" value={form.variedad_id} onChange={e => setForm(f=>({...f,variedad_id:e.target.value}))} required>
            <option value="">Seleccionar variedad...</option>
            {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Fecha cosecha" type="date" value={form.fecha_cosecha} onChange={e => setForm(f=>({...f,fecha_cosecha:e.target.value}))} required />
            <Input label="Tallos cosechados" type="number" min="1" value={form.tallos_cosechados} onChange={e => setForm(f=>({...f,tallos_cosechados:e.target.value}))} required />
            <Input label="Tallos descartados" type="number" min="0" value={form.tallos_descartados} onChange={e => setForm(f=>({...f,tallos_descartados:e.target.value}))} />
            <Input label="Motivo descarte" value={form.motivo_descarte} onChange={e => setForm(f=>({...f,motivo_descarte:e.target.value}))} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Registrar</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
