import { useEffect, useState } from 'react'
import { Plus, Search, QrCode, Package, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardBody, CardHeader, StateBadge, Modal,
         Input, Select, PageLoader, EmptyState } from '../../components/ui'
import Scanner from '../../components/Scanner'

export default function Bunches() {
  const { user } = useAuthStore()
  const [bunches,    setBunches]    = useState([])
  const [stock,      setStock]      = useState([])
  const [variedades, setVariedades] = useState([])
  const [grados,     setGrados]     = useState([])
  const [longitudes, setLongitudes] = useState([])
  const [fincas,     setFincas]     = useState([])
  const [loading,    setLoading]    = useState(true)
  const [fincaId,    setFincaId]    = useState(user?.fincas?.[0] || '')
  const [scanOpen,   setScanOpen]   = useState(false)
  const [armarOpen,  setArmarOpen]  = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [tab,        setTab]        = useState('lista') // lista | stock
  const [filters,    setFilters]    = useState({ estado: 'en_frio', variedad_id: '', grado_id: '' })

  const [form, setForm] = useState({
    finca_id: '', variedad_id: '', grado_id: '',
    longitud_id: '', fecha_corte: '', num_tallos: 25, cantidad: 1,
  })

  const load = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({ finca_id: fincaId, ...filters })
      const [b, s] = await Promise.all([
        api.get(`/bunches?${params}`),
        api.get(`/bunches/stock-resumen?finca_id=${fincaId}`),
      ])
      setBunches(b.data)
      setStock(s.data)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
    api.get('/catalogo/variedades').then(r => setVariedades(r.data))
    api.get('/catalogo/grados').then(r => setGrados(r.data))
    api.get('/catalogo/longitudes').then(r => setLongitudes(r.data))
  }, [])

  useEffect(() => { load() }, [fincaId, filters])

  // Escanear un código
  const handleScan = async codigo => {
    setScanOpen(false)
    try {
      const { data } = await api.get(`/bunches/scan/${encodeURIComponent(codigo)}`)
      setScanResult(data)
      toast.success(`Bunch encontrado: ${data.variedad} — ${data.grado}`)
    } catch {
      toast.error('Código no encontrado: ' + codigo)
    }
  }

  // Armar bunch(es)
  const handleArmar = async e => {
    e.preventDefault()
    const load = toast.loading('Armando bunches...')
    try {
      const endpoint = form.cantidad > 1 ? '/bunches/masivo' : '/bunches'
      const { data } = await api.post(endpoint, { ...form, finca_id: fincaId })
      toast.dismiss(load)
      toast.success(data.message)
      setArmarOpen(false)
      setForm(f => ({ ...f, cantidad: 1, num_tallos: 25 }))
      await load()
    } catch (err) {
      toast.dismiss(load)
      toast.error(err.response?.data?.message || 'Error al armar')
    }
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Bunches</h1>
          <p className="text-earth-500 text-sm font-body">Inventario de cuarto frío</p>
        </div>
        <div className="flex gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Button variant="secondary" icon={QrCode} onClick={() => setScanOpen(true)}>Escanear</Button>
          <Button variant="primary"   icon={Plus}   onClick={() => setArmarOpen(true)}>Armar</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-earth-100 rounded-xl w-fit">
        {[['lista','Lista completa'],['stock','Resumen stock']].map(([k,v]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-1.5 rounded-lg text-sm font-display font-medium transition-all
              ${tab === k ? 'bg-white text-earth-900 shadow-sm' : 'text-earth-600 hover:text-earth-900'}`}>
            {v}
          </button>
        ))}
      </div>

      {tab === 'lista' && (
        <>
          {/* Filtros */}
          <Card>
            <CardBody className="flex flex-wrap gap-3 py-3">
              <select value={filters.estado} onChange={e => setFilters(f=>({...f,estado:e.target.value}))}
                className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-body bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
                <option value="">Todos los estados</option>
                <option value="en_frio">En frío</option>
                <option value="reservado">Reservado</option>
                <option value="vendido">Vendido</option>
              </select>
              <select value={filters.variedad_id} onChange={e => setFilters(f=>({...f,variedad_id:e.target.value}))}
                className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-body bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
                <option value="">Todas las variedades</option>
                {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
              </select>
              <select value={filters.grado_id} onChange={e => setFilters(f=>({...f,grado_id:e.target.value}))}
                className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-body bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
                <option value="">Todos los grados</option>
                {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
              </select>
            </CardBody>
          </Card>

          {/* Tabla */}
          <Card>
            {loading ? <PageLoader /> : bunches.length === 0 ? (
              <EmptyState icon={Package} title="Sin bunches" description="No hay bunches con estos filtros." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-earth-100">
                      {['Código','Variedad','Grado','Longitud','Tallos','Fecha corte','Estado'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-earth-50">
                    {bunches.map(b => (
                      <tr key={b.id} className="hover:bg-earth-50/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-earth-600">{b.codigo_barras}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: b.color_principal || '#ccc'}} />
                            <span className="font-display font-medium text-earth-800">{b.variedad}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-earth-700">{b.grado}</td>
                        <td className="px-4 py-3 text-earth-700">{b.longitud}</td>
                        <td className="px-4 py-3 font-display font-semibold text-earth-900">{b.num_tallos}</td>
                        <td className="px-4 py-3 text-earth-600">{b.fecha_corte}</td>
                        <td className="px-4 py-3"><StateBadge state={b.estado} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {tab === 'stock' && (
        <Card>
          <CardHeader><h3 className="font-display font-semibold text-earth-900">Stock disponible en frío</h3></CardHeader>
          {loading ? <PageLoader /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-earth-100">
                    {['Variedad','Grado','Longitud','Bunches','Tallos totales'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-earth-50">
                  {stock.map((s, i) => (
                    <tr key={i} className="hover:bg-earth-50/50 transition-colors">
                      <td className="px-4 py-3 font-display font-medium text-earth-800">{s.variedad}</td>
                      <td className="px-4 py-3 text-earth-700">{s.grado}</td>
                      <td className="px-4 py-3 text-earth-700">{s.longitud}</td>
                      <td className="px-4 py-3 font-display font-bold text-forest-700">{s.total_bunches}</td>
                      <td className="px-4 py-3 font-display font-semibold text-earth-900">{s.total_tallos?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Modal Escáner */}
      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title="Escanear Bunch" size="sm">
        <Scanner onScan={handleScan} active={scanOpen} />
        <p className="text-xs text-earth-500 text-center mt-3">Apunta la cámara al código del bunch</p>
      </Modal>

      {/* Modal resultado escaneo */}
      {scanResult && (
        <Modal open={!!scanResult} onClose={() => setScanResult(null)} title="Bunch encontrado">
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-forest-50 border border-forest-200">
              <p className="font-mono text-xs text-forest-600 mb-3">{scanResult.codigo_barras}</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Variedad', scanResult.variedad],
                  ['Grado',    scanResult.grado],
                  ['Longitud', scanResult.longitud],
                  ['Tallos',   scanResult.num_tallos],
                  ['Finca',    scanResult.finca],
                  ['Estado',   <StateBadge state={scanResult.estado} />],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-xs text-earth-500 font-display font-medium">{k}</p>
                    <p className="font-display font-semibold text-earth-900 mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
            </div>
            <Button variant="secondary" className="w-full justify-center" onClick={() => { setScanResult(null); setScanOpen(true) }}>
              Escanear otro
            </Button>
          </div>
        </Modal>
      )}

      {/* Modal Armar Bunch */}
      <Modal open={armarOpen} onClose={() => setArmarOpen(false)} title="Armar Bunches">
        <form onSubmit={handleArmar} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Variedad" value={form.variedad_id} onChange={e => setForm(f=>({...f,variedad_id:e.target.value}))} required>
              <option value="">Seleccionar...</option>
              {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
            </Select>
            <Select label="Grado" value={form.grado_id} onChange={e => setForm(f=>({...f,grado_id:e.target.value}))} required>
              <option value="">Seleccionar...</option>
              {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </Select>
            <Select label="Longitud" value={form.longitud_id} onChange={e => setForm(f=>({...f,longitud_id:e.target.value}))} required>
              <option value="">Seleccionar...</option>
              {longitudes.map(l => <option key={l.id} value={l.id}>{l.etiqueta}</option>)}
            </Select>
            <Input label="Fecha de corte" type="date" value={form.fecha_corte} onChange={e => setForm(f=>({...f,fecha_corte:e.target.value}))} required />
            <Input label="Tallos por bunch" type="number" min="1" value={form.num_tallos} onChange={e => setForm(f=>({...f,num_tallos:+e.target.value}))} />
            <Input label="Cantidad de bunches" type="number" min="1" max="500" value={form.cantidad} onChange={e => setForm(f=>({...f,cantidad:+e.target.value}))} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setArmarOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">
              Armar {form.cantidad > 1 ? `${form.cantidad} bunches` : 'bunch'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
