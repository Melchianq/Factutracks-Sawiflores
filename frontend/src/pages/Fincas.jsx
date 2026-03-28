import { useEffect, useState } from 'react'
import { Plus, Building2, Layers, AlignLeft, ChevronRight, Pencil, MapPin } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/client'
import useAuthStore from '../store/auth'
import { Button, Card, CardHeader, CardBody, Modal, Input, Select, PageLoader, EmptyState } from '../components/ui'

export default function Fincas() {
  const { user } = useAuthStore()

  const [fincas,     setFincas]     = useState([])
  const [bloques,    setBloques]    = useState([])
  const [camas,      setCamas]      = useState([])
  const [variedades, setVaridades]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [loadingBloques, setLoadingBloques] = useState(false)
  const [loadingCamas,   setLoadingCamas]   = useState(false)

  const [fincaActiva,  setFincaActiva]  = useState(null)
  const [bloqueActivo, setBloqueActivo] = useState(null)

  const [modal, setModal] = useState(null) // 'finca'|'bloque'|'cama'

  // Formularios
  const [formFinca,  setFormFinca]  = useState({ nombre:'', codigo:'', pais:'Ecuador', ciudad:'', hectareas:'', zona_horaria:'America/Guayaquil' })
  const [formBloque, setFormBloque] = useState({ nombre:'', codigo:'', area_m2:'' })
  const [formCama,   setFormCama]   = useState({ codigo:'', variedad_id:'', num_plantas:'', largo_metros:'', ancho_metros:'', fecha_siembra:'' })

  // ── Cargar datos ──────────────────────────────────────
  const loadFincas = async () => {
    setLoading(true)
    const { data } = await api.get('/fincas')
    setFincas(data)
    setLoading(false)
  }

  useEffect(() => {
    loadFincas()
    api.get('/catalogo/variedades').then(r => setVaridades(r.data))
  }, [])

  const seleccionarFinca = async finca => {
    setFincaActiva(finca)
    setBloqueActivo(null)
    setCamas([])
    setLoadingBloques(true)
    const { data } = await api.get(`/fincas/${finca.id}/bloques`)
    setBloques(data)
    setLoadingBloques(false)
  }

  const seleccionarBloque = async bloque => {
    setBloqueActivo(bloque)
    setLoadingCamas(true)
    const { data } = await api.get(`/bloques/${bloque.id}/camas`)
    setCamas(data)
    setLoadingCamas(false)
  }

  // ── Crear finca ───────────────────────────────────────
  const crearFinca = async e => {
    e.preventDefault()
    const t = toast.loading('Creando finca...')
    try {
      await api.post('/fincas', { ...formFinca, empresa_id: user.empresaId })
      toast.dismiss(t); toast.success('Finca creada')
      setModal(null)
      setFormFinca({ nombre:'', codigo:'', pais:'Ecuador', ciudad:'', hectareas:'', zona_horaria:'America/Guayaquil' })
      loadFincas()
    } catch (err) { toast.dismiss(t); toast.error(err.response?.data?.message || 'Error') }
  }

  // ── Crear bloque ──────────────────────────────────────
  const crearBloque = async e => {
    e.preventDefault()
    const t = toast.loading('Creando bloque...')
    try {
      await api.post(`/fincas/${fincaActiva.id}/bloques`, formBloque)
      toast.dismiss(t); toast.success('Bloque creado')
      setModal(null)
      setFormBloque({ nombre:'', codigo:'', area_m2:'' })
      const { data } = await api.get(`/fincas/${fincaActiva.id}/bloques`)
      setBloques(data)
    } catch (err) { toast.dismiss(t); toast.error(err.response?.data?.message || 'Error') }
  }

  // ── Crear cama ────────────────────────────────────────
  const crearCama = async e => {
    e.preventDefault()
    const t = toast.loading('Creando cama...')
    try {
      await api.post(`/bloques/${bloqueActivo.id}/camas`, formCama)
      toast.dismiss(t); toast.success('Cama creada')
      setModal(null)
      setFormCama({ codigo:'', variedad_id:'', num_plantas:'', largo_metros:'', ancho_metros:'', fecha_siembra:'' })
      const { data } = await api.get(`/bloques/${bloqueActivo.id}/camas`)
      setCamas(data)
    } catch (err) { toast.dismiss(t); toast.error(err.response?.data?.message || 'Error') }
  }

  const setF = field => e => setFormFinca(f  => ({ ...f, [field]: e.target.value }))
  const setB = field => e => setFormBloque(f => ({ ...f, [field]: e.target.value }))
  const setC = field => e => setFormCama(f   => ({ ...f, [field]: e.target.value }))

  return (
    <div className="space-y-6 fade-in">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Fincas y Estructura</h1>
          <p className="text-earth-500 text-sm font-body">Gestiona fincas, bloques e invernaderos, y camas</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setModal('finca')}>
          Nueva finca
        </Button>
      </div>

      {/* ── Instrucción de flujo ── */}
      <div className="flex items-center gap-2 text-xs text-earth-500 font-body bg-earth-50 border border-earth-200 rounded-xl px-4 py-2.5">
        <span className="font-display font-semibold text-earth-700">Flujo:</span>
        <span>Selecciona una finca</span>
        <ChevronRight size={12} />
        <span>Crea o selecciona un bloque</span>
        <ChevronRight size={12} />
        <span>Crea y gestiona las camas</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ══ COLUMNA 1: FINCAS ══ */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <Building2 size={16} className="text-forest-600" /> Fincas
              {fincas.length > 0 && (
                <span className="text-xs bg-earth-100 text-earth-600 px-2 py-0.5 rounded-full font-body">
                  {fincas.length}
                </span>
              )}
            </h3>
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setModal('finca')}>
              Nueva
            </Button>
          </CardHeader>
          <CardBody className="p-0">
            {loading ? <div className="py-8"><PageLoader /></div> : fincas.length === 0 ? (
              <EmptyState icon={Building2} title="Sin fincas"
                description="Crea tu primera finca para comenzar."
                action={<Button variant="primary" size="sm" icon={Plus} onClick={() => setModal('finca')}>Nueva finca</Button>}
              />
            ) : (
              <div className="divide-y divide-earth-50">
                {fincas.map(f => (
                  <button key={f.id} onClick={() => seleccionarFinca(f)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-earth-50 transition-colors
                      ${fincaActiva?.id === f.id ? 'bg-forest-50 border-l-3 border-forest-500' : ''}`}
                    style={fincaActiva?.id === f.id ? { borderLeft: '3px solid #2d855a' } : {}}
                  >
                    <div className="w-10 h-10 rounded-xl bg-forest-100 flex items-center justify-center shrink-0">
                      <span className="text-xs font-display font-bold text-forest-700 leading-tight text-center">{f.codigo}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-earth-900 text-sm truncate">{f.nombre}</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <MapPin size={10} className="text-earth-400" />
                        <p className="text-xs text-earth-500">{f.pais}{f.ciudad ? ` · ${f.ciudad}` : ''}</p>
                      </div>
                      {f.hectareas && <p className="text-xs text-forest-600 font-display font-semibold mt-0.5">{f.hectareas} ha</p>}
                    </div>
                    <ChevronRight size={14} className={`shrink-0 transition-colors ${fincaActiva?.id === f.id ? 'text-forest-500' : 'text-earth-300'}`} />
                  </button>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* ══ COLUMNA 2: BLOQUES ══ */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <Layers size={16} className="text-forest-600" /> Bloques
              {bloques.length > 0 && (
                <span className="text-xs bg-earth-100 text-earth-600 px-2 py-0.5 rounded-full font-body">
                  {bloques.length}
                </span>
              )}
            </h3>
            {fincaActiva && (
              <Button variant="primary" size="sm" icon={Plus}
                onClick={() => { setFormBloque({ nombre:'', codigo:'', area_m2:'' }); setModal('bloque') }}>
                Nuevo bloque
              </Button>
            )}
          </CardHeader>
          <CardBody className="p-0">
            {!fincaActiva ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <div className="w-12 h-12 rounded-2xl bg-earth-100 flex items-center justify-center mb-3">
                  <Building2 size={22} className="text-earth-400" />
                </div>
                <p className="font-display font-medium text-earth-500 text-sm">Selecciona una finca</p>
                <p className="text-xs text-earth-400 mt-1">para ver y crear sus bloques</p>
              </div>
            ) : loadingBloques ? (
              <div className="py-8"><PageLoader /></div>
            ) : bloques.length === 0 ? (
              <EmptyState icon={Layers} title="Sin bloques"
                description={`${fincaActiva.nombre} no tiene bloques aún.`}
                action={
                  <Button variant="primary" size="sm" icon={Plus}
                    onClick={() => { setFormBloque({ nombre:'', codigo:'', area_m2:'' }); setModal('bloque') }}>
                    Crear primer bloque
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-earth-50">
                {bloques.map(b => (
                  <button key={b.id} onClick={() => seleccionarBloque(b)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-earth-50 transition-colors
                      ${bloqueActivo?.id === b.id ? 'bg-forest-50' : ''}`}
                    style={bloqueActivo?.id === b.id ? { borderLeft: '3px solid #2d855a' } : {}}
                  >
                    <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                      <Layers size={16} className="text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-earth-900 text-sm">{b.nombre}</p>
                      <p className="text-xs text-earth-500 mt-0.5">
                        {b.codigo}
                        {b.area_m2 ? ` · ${b.area_m2} m²` : ''}
                      </p>
                    </div>
                    <ChevronRight size={14} className={`shrink-0 ${bloqueActivo?.id === b.id ? 'text-forest-500' : 'text-earth-300'}`} />
                  </button>
                ))}

                {/* Botón de crear siempre visible al fondo */}
                <div className="px-4 py-3">
                  <Button variant="secondary" size="sm" icon={Plus} className="w-full justify-center"
                    onClick={() => { setFormBloque({ nombre:'', codigo:'', area_m2:'' }); setModal('bloque') }}>
                    Agregar otro bloque
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>

        {/* ══ COLUMNA 3: CAMAS ══ */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
              <AlignLeft size={16} className="text-forest-600" /> Camas
              {camas.length > 0 && (
                <span className="text-xs bg-earth-100 text-earth-600 px-2 py-0.5 rounded-full font-body">
                  {camas.length}
                </span>
              )}
            </h3>
            {bloqueActivo && (
              <Button variant="primary" size="sm" icon={Plus}
                onClick={() => { setFormCama({ codigo:'', variedad_id:'', num_plantas:'', largo_metros:'', ancho_metros:'', fecha_siembra:'' }); setModal('cama') }}>
                Nueva cama
              </Button>
            )}
          </CardHeader>
          <CardBody className="p-0">
            {!bloqueActivo ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <div className="w-12 h-12 rounded-2xl bg-earth-100 flex items-center justify-center mb-3">
                  <Layers size={22} className="text-earth-400" />
                </div>
                <p className="font-display font-medium text-earth-500 text-sm">Selecciona un bloque</p>
                <p className="text-xs text-earth-400 mt-1">para ver y crear sus camas</p>
              </div>
            ) : loadingCamas ? (
              <div className="py-8"><PageLoader /></div>
            ) : camas.length === 0 ? (
              <EmptyState icon={AlignLeft} title="Sin camas"
                description={`${bloqueActivo.nombre} no tiene camas aún.`}
                action={
                  <Button variant="primary" size="sm" icon={Plus}
                    onClick={() => { setFormCama({ codigo:'', variedad_id:'', num_plantas:'', largo_metros:'', ancho_metros:'', fecha_siembra:'' }); setModal('cama') }}>
                    Crear primera cama
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col h-full">
                <div className="divide-y divide-earth-50 max-h-[380px] overflow-y-auto scrollbar-thin flex-1">
                  {camas.map(c => (
                    <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.color_principal || '#d1d5db' }} />
                      <div className="flex-1 min-w-0">
                        <p className="font-display font-semibold text-earth-900 text-sm">{c.codigo}</p>
                        <p className="text-xs text-earth-500 mt-0.5">
                          {c.variedad || 'Sin variedad asignada'}
                          {c.num_plantas ? ` · ${c.num_plantas} plantas` : ''}
                        </p>
                        {c.fecha_siembra && (
                          <p className="text-xs text-earth-400">Siembra: {c.fecha_siembra}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Botón crear siempre visible */}
                <div className="px-4 py-3 border-t border-earth-100">
                  <Button variant="secondary" size="sm" icon={Plus} className="w-full justify-center"
                    onClick={() => { setFormCama({ codigo:'', variedad_id:'', num_plantas:'', largo_metros:'', ancho_metros:'', fecha_siembra:'' }); setModal('cama') }}>
                    Agregar otra cama
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ══ RESUMEN DE LA FINCA SELECCIONADA ══ */}
      {fincaActiva && (
        <Card>
          <CardBody className="flex flex-wrap gap-6 py-4">
            <div>
              <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Finca</p>
              <p className="font-display font-bold text-earth-900 mt-0.5">{fincaActiva.nombre}</p>
            </div>
            <div>
              <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Código</p>
              <p className="font-mono font-bold text-earth-900 mt-0.5">{fincaActiva.codigo}</p>
            </div>
            <div>
              <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Bloques</p>
              <p className="font-display font-bold text-forest-700 mt-0.5">{bloques.length}</p>
            </div>
            {bloqueActivo && (
              <div>
                <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Camas en {bloqueActivo.nombre}</p>
                <p className="font-display font-bold text-forest-700 mt-0.5">{camas.length}</p>
              </div>
            )}
            {fincaActiva.hectareas && (
              <div>
                <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Superficie</p>
                <p className="font-display font-bold text-earth-900 mt-0.5">{fincaActiva.hectareas} ha</p>
              </div>
            )}
            <div>
              <p className="text-xs text-earth-500 font-display font-semibold uppercase tracking-wide">Zona horaria</p>
              <p className="font-display font-bold text-earth-900 mt-0.5">{fincaActiva.zona_horaria}</p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* ══ MODAL NUEVA FINCA ══ */}
      <Modal open={modal === 'finca'} onClose={() => setModal(null)} title="Nueva Finca">
        <form onSubmit={crearFinca} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nombre *" value={formFinca.nombre} onChange={setF('nombre')} required />
            <Input label="Código *" placeholder="ECU01"
              value={formFinca.codigo}
              onChange={e => setFormFinca(f => ({ ...f, codigo: e.target.value.toUpperCase() }))}
              required />
            <Input label="País *" value={formFinca.pais} onChange={setF('pais')} required />
            <Input label="Ciudad" value={formFinca.ciudad} onChange={setF('ciudad')} />
            <Input label="Hectáreas" type="number" step="0.01" value={formFinca.hectareas} onChange={setF('hectareas')} />
            <Select label="Zona horaria" value={formFinca.zona_horaria} onChange={setF('zona_horaria')}>
              <option value="America/Guayaquil">Ecuador (UTC-5)</option>
              <option value="America/New_York">USA Este (UTC-5/-4)</option>
              <option value="America/Los_Angeles">USA Oeste (UTC-8/-7)</option>
              <option value="America/Bogota">Colombia (UTC-5)</option>
              <option value="America/Lima">Perú (UTC-5)</option>
              <option value="America/Mexico_City">México (UTC-6)</option>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModal(null)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Crear finca</Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL NUEVO BLOQUE ══ */}
      <Modal open={modal === 'bloque'} onClose={() => setModal(null)}
        title={`Nuevo Bloque — ${fincaActiva?.nombre || ''}`}>
        <form onSubmit={crearBloque} className="space-y-4">
          <div className="p-3 rounded-xl bg-forest-50 border border-forest-200 text-xs text-forest-700 font-body">
            📍 Finca: <strong>{fincaActiva?.nombre}</strong> ({fincaActiva?.codigo})
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nombre *" placeholder="Bloque A / Invernadero 1"
              value={formBloque.nombre} onChange={setB('nombre')} required />
            <Input label="Código *" placeholder="BLQ-A"
              value={formBloque.codigo} onChange={setB('codigo')} required />
            <Input label="Área (m²)" type="number" step="0.01"
              value={formBloque.area_m2} onChange={setB('area_m2')} className="col-span-2" />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModal(null)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Crear bloque</Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL NUEVA CAMA ══ */}
      <Modal open={modal === 'cama'} onClose={() => setModal(null)}
        title={`Nueva Cama — ${bloqueActivo?.nombre || ''}`}>
        <form onSubmit={crearCama} className="space-y-4">
          <div className="p-3 rounded-xl bg-forest-50 border border-forest-200 text-xs text-forest-700 font-body">
            📍 <strong>{fincaActiva?.nombre}</strong> → <strong>{bloqueActivo?.nombre}</strong>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Código *" placeholder="C-01"
              value={formCama.codigo} onChange={setC('codigo')} required />
            <Select label="Variedad sembrada" value={formCama.variedad_id} onChange={setC('variedad_id')}>
              <option value="">Sin asignar</option>
              {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
            </Select>
            <Input label="N° de plantas" type="number"
              value={formCama.num_plantas} onChange={setC('num_plantas')} />
            <Input label="Fecha de siembra" type="date"
              value={formCama.fecha_siembra} onChange={setC('fecha_siembra')} />
            <Input label="Largo (m)" type="number" step="0.1"
              value={formCama.largo_metros} onChange={setC('largo_metros')} />
            <Input label="Ancho (m)" type="number" step="0.1"
              value={formCama.ancho_metros} onChange={setC('ancho_metros')} />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModal(null)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Crear cama</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
