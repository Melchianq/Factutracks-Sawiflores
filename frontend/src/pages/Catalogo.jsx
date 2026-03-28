import { useEffect, useState } from 'react'
import { Plus, Pencil, Flower2, DollarSign, Tag, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import api from '../api/client'
import useAuthStore from '../store/auth'
import {
  Button, Card, CardHeader, CardBody, Badge, Modal,
  Input, Select, PageLoader, EmptyState
} from '../components/ui'

// ── Colores por tipo de flor ──────────────────────────────
const TIPO_COLOR = {
  rosa:        { bg: '#fce7f3', text: '#9d174d', emoji: '🌹' },
  clavel:      { bg: '#fef3c7', text: '#92400e', emoji: '🌸' },
  gypsophila:  { bg: '#f0fdf4', text: '#166534', emoji: '🤍' },
  limonium:    { bg: '#ede9fe', text: '#5b21b6', emoji: '💜' },
  crisantemo:  { bg: '#fef9c3', text: '#854d0e', emoji: '🌼' },
  lilium:      { bg: '#fff1f2', text: '#be123c', emoji: '🌺' },
  otro:        { bg: '#f1f5f9', text: '#475569', emoji: '🌿' },
}

const TIPOS_FLOR = ['rosa','clavel','gypsophila','limonium','crisantemo','lilium','otro']

function TipoBadge({ tipo }) {
  const cfg = TIPO_COLOR[tipo] || TIPO_COLOR.otro
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-display font-semibold"
      style={{ backgroundColor: cfg.bg, color: cfg.text }}>
      {cfg.emoji} {tipo}
    </span>
  )
}

export default function Catalogo() {
  const { user } = useAuthStore()
  const [tab,          setTab]          = useState('variedades')
  const [variedades,   setVariedades]   = useState([])
  const [grados,       setGrados]       = useState([])
  const [longitudes,   setLongitudes]   = useState([])
  const [precios,      setPrecios]      = useState([])
  const [loading,      setLoading]      = useState(true)
  const [busqueda,     setBusqueda]     = useState('')

  // Modales
  const [modalVar,     setModalVar]     = useState(false)
  const [modalPrecio,  setModalPrecio]  = useState(false)
  const [editVar,      setEditVar]      = useState(null)
  const [editPrecio,   setEditPrecio]   = useState(null)

  // Formulario variedad
  const emptyVar = {
    nombre: '', nombre_comercial: '', tipo_flor: 'rosa',
    color_principal: '', color_secundario: '', dias_al_corte: 60, descripcion: '',
  }
  const [formVar, setFormVar] = useState(emptyVar)

  // Formulario precio
  const emptyPrecio = {
    variedad_id: '', grado_id: '', longitud_id: '',
    precio: '', vigente_desde: format(new Date(), 'yyyy-MM-dd'), vigente_hasta: '',
  }
  const [formPrecio, setFormPrecio] = useState(emptyPrecio)

  // Filtro de precios
  const [filtroPrecio, setFiltroPrecio] = useState({ variedad_id: '', grado_id: '' })

  const load = async () => {
    setLoading(true)
    try {
      const [v, g, l, p] = await Promise.all([
        api.get('/catalogo/variedades'),
        api.get('/catalogo/grados'),
        api.get('/catalogo/longitudes'),
        api.get('/catalogo/precios'),
      ])
      setVariedades(v.data)
      setGrados(g.data)
      setLongitudes(l.data)
      setPrecios(p.data)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  // ── Variedades ────────────────────────────────────────
  const openCrearVar = () => {
    setEditVar(null)
    setFormVar(emptyVar)
    setModalVar(true)
  }

  const openEditarVar = v => {
    setEditVar(v)
    setFormVar({
      nombre:           v.nombre,
      nombre_comercial: v.nombre_comercial || '',
      tipo_flor:        v.tipo_flor,
      color_principal:  v.color_principal || '',
      color_secundario: v.color_secundario || '',
      dias_al_corte:    v.dias_al_corte,
      descripcion:      v.descripcion || '',
    })
    setModalVar(true)
  }

  const handleSubmitVar = async e => {
    e.preventDefault()
    const t = toast.loading(editVar ? 'Actualizando...' : 'Creando variedad...')
    try {
      if (editVar) {
        await api.put(`/catalogo/variedades/${editVar.id}`, formVar)
      } else {
        await api.post('/catalogo/variedades', formVar)
      }
      toast.dismiss(t)
      toast.success(editVar ? 'Variedad actualizada' : 'Variedad creada')
      setModalVar(false)
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al guardar')
    }
  }

  // ── Precios ───────────────────────────────────────────
  const openCrearPrecio = () => {
    setEditPrecio(null)
    setFormPrecio(emptyPrecio)
    setModalPrecio(true)
  }

  const openEditarPrecio = p => {
    setEditPrecio(p)
    setFormPrecio({
      variedad_id:   p.variedad_id,
      grado_id:      p.grado_id,
      longitud_id:   p.longitud_id,
      precio:        p.precio,
      vigente_desde: p.vigente_desde?.split('T')[0] || '',
      vigente_hasta: p.vigente_hasta?.split('T')[0] || '',
    })
    setModalPrecio(true)
  }

  const handleSubmitPrecio = async e => {
    e.preventDefault()
    const t = toast.loading(editPrecio ? 'Actualizando precio...' : 'Creando precio...')
    try {
      if (editPrecio) {
        await api.put(`/catalogo/precios/${editPrecio.id}`, formPrecio)
      } else {
        await api.post('/catalogo/precios', formPrecio)
      }
      toast.dismiss(t)
      toast.success(editPrecio ? 'Precio actualizado' : 'Precio creado')
      setModalPrecio(false)
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al guardar')
    }
  }

  // ── Filtros ───────────────────────────────────────────
  const variedadesFiltradas = variedades.filter(v =>
    v.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (v.nombre_comercial || '').toLowerCase().includes(busqueda.toLowerCase())
  )

  const preciosFiltrados = precios.filter(p =>
    (!filtroPrecio.variedad_id || String(p.variedad_id) === String(filtroPrecio.variedad_id)) &&
    (!filtroPrecio.grado_id    || String(p.grado_id)    === String(filtroPrecio.grado_id))
  )

  // Agrupar precios por variedad para la vista
  const preciosAgrupados = preciosFiltrados.reduce((acc, p) => {
    if (!acc[p.variedad]) acc[p.variedad] = []
    acc[p.variedad].push(p)
    return acc
  }, {})

  const setVar = field => e => setFormVar(f => ({ ...f, [field]: e.target.value }))
  const setPrecio = field => e => setFormPrecio(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Catálogo</h1>
          <p className="text-earth-500 text-sm font-body">Variedades, grados y lista de precios</p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={tab === 'variedades' ? openCrearVar : openCrearPrecio}
        >
          {tab === 'variedades' ? 'Nueva variedad' : 'Nuevo precio'}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-earth-100 rounded-xl w-fit">
        {[
          ['variedades', 'Variedades', Flower2],
          ['precios',    'Lista de precios', DollarSign],
          ['grados',     'Grados y longitudes', Tag],
        ].map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-display font-medium transition-all
              ${tab === k ? 'bg-white text-earth-900 shadow-sm' : 'text-earth-600 hover:text-earth-900'}`}>
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* ══ TAB VARIEDADES ══ */}
      {tab === 'variedades' && (
        <div className="space-y-4">
          {/* Buscador */}
          <div className="relative w-full sm:w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-earth-400" />
            <input
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar variedad..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent"
            />
          </div>

          {loading ? <PageLoader /> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {variedadesFiltradas.length === 0 ? (
                <div className="col-span-full">
                  <Card>
                    <EmptyState icon={Flower2} title="Sin variedades"
                      description="Crea la primera variedad del catálogo."
                      action={<Button variant="primary" size="sm" icon={Plus} onClick={openCrearVar}>Nueva variedad</Button>}
                    />
                  </Card>
                </div>
              ) : variedadesFiltradas.map(v => (
                <Card key={v.id} className="hover:shadow-card-hover transition-shadow">
                  <CardBody className="space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {/* Círculo de color */}
                        <div className="w-8 h-8 rounded-lg shrink-0 border border-earth-200 shadow-sm"
                          style={{ backgroundColor: v.color_principal || '#e5d9c9' }} />
                        <div>
                          <p className="font-display font-bold text-earth-900 text-sm leading-tight">{v.nombre}</p>
                          {v.nombre_comercial && (
                            <p className="text-xs text-earth-500 font-body">{v.nombre_comercial}</p>
                          )}
                        </div>
                      </div>
                      <button onClick={() => openEditarVar(v)}
                        className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-400 hover:text-earth-700 transition-colors shrink-0">
                        <Pencil size={13} />
                      </button>
                    </div>

                    {/* Tipo */}
                    <TipoBadge tipo={v.tipo_flor} />

                    {/* Atributos */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-earth-50">
                        <p className="text-earth-500 font-display font-medium">Días al corte</p>
                        <p className="font-display font-bold text-forest-700 text-base">{v.dias_al_corte}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-earth-50">
                        <p className="text-earth-500 font-display font-medium">Color</p>
                        <p className="font-display font-semibold text-earth-800 truncate">{v.color_principal || '—'}</p>
                      </div>
                    </div>

                    {/* Precio base si existe */}
                    {(() => {
                      const ps = precios.filter(p => p.variedad_id === v.id)
                      if (!ps.length) return (
                        <p className="text-xs text-earth-400 italic">Sin precios definidos</p>
                      )
                      const minP = Math.min(...ps.map(p => parseFloat(p.precio)))
                      const maxP = Math.max(...ps.map(p => parseFloat(p.precio)))
                      return (
                        <div className="flex items-center gap-1 text-xs font-display font-semibold text-forest-700">
                          <DollarSign size={11} />
                          {minP === maxP
                            ? `$${minP.toFixed(2)}`
                            : `$${minP.toFixed(2)} — $${maxP.toFixed(2)}`
                          }
                          <span className="text-earth-400 font-normal">/ tallo</span>
                        </div>
                      )
                    })()}
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ TAB PRECIOS ══ */}
      {tab === 'precios' && (
        <div className="space-y-4">
          {/* Filtros */}
          <Card>
            <CardBody className="flex flex-wrap gap-3 py-3">
              <Select value={filtroPrecio.variedad_id}
                onChange={e => setFiltroPrecio(f => ({ ...f, variedad_id: e.target.value }))}>
                <option value="">Todas las variedades</option>
                {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
              </Select>
              <Select value={filtroPrecio.grado_id}
                onChange={e => setFiltroPrecio(f => ({ ...f, grado_id: e.target.value }))}>
                <option value="">Todos los grados</option>
                {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
              </Select>
            </CardBody>
          </Card>

          {loading ? <PageLoader /> : preciosFiltrados.length === 0 ? (
            <Card>
              <EmptyState icon={DollarSign} title="Sin precios"
                description="Define los precios del catálogo por variedad, grado y longitud."
                action={<Button variant="primary" size="sm" icon={Plus} onClick={openCrearPrecio}>Nuevo precio</Button>}
              />
            </Card>
          ) : (
            Object.entries(preciosAgrupados).map(([variedad, items]) => (
              <Card key={variedad}>
                <CardHeader className="py-3">
                  <h3 className="font-display font-semibold text-earth-900">{variedad}</h3>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-earth-100">
                        {['Grado','Longitud','Precio USD','Vigente desde','Vigente hasta',''].map(h => (
                          <th key={h} className="px-4 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-earth-50">
                      {items
                        .sort((a,b) => a.longitud_id - b.longitud_id)
                        .map(p => (
                        <tr key={p.id} className="hover:bg-earth-50/50">
                          <td className="px-4 py-2.5">
                            <Badge variant="default">{p.grado}</Badge>
                          </td>
                          <td className="px-4 py-2.5 font-display font-semibold text-earth-800">{p.longitud}</td>
                          <td className="px-4 py-2.5 font-display font-bold text-forest-700 text-base">
                            ${parseFloat(p.precio).toFixed(4)}
                          </td>
                          <td className="px-4 py-2.5 text-earth-600 text-xs">{p.vigente_desde?.split('T')[0]}</td>
                          <td className="px-4 py-2.5 text-earth-600 text-xs">
                            {p.vigente_hasta ? p.vigente_hasta.split('T')[0] : <span className="text-earth-300">Sin vencimiento</span>}
                          </td>
                          <td className="px-4 py-2.5">
                            <button onClick={() => openEditarPrecio(p)}
                              className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-400 hover:text-earth-700 transition-colors">
                              <Pencil size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* ══ TAB GRADOS Y LONGITUDES ══ */}
      {tab === 'grados' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Grados */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900">Grados de calidad</h3>
            </CardHeader>
            {loading ? <PageLoader /> : (
              <div className="divide-y divide-earth-50">
                {grados.map((g, i) => (
                  <div key={g.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-7 h-7 rounded-lg bg-forest-100 flex items-center justify-center shrink-0">
                      <span className="text-xs font-display font-bold text-forest-700">{i + 1}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-display font-semibold text-earth-900">{g.nombre}</p>
                      {g.descripcion && <p className="text-xs text-earth-500 font-body">{g.descripcion}</p>}
                    </div>
                    <Badge variant={g.activo ? 'green' : 'red'}>
                      {g.activo ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Longitudes */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900">Longitudes de tallo</h3>
            </CardHeader>
            {loading ? <PageLoader /> : (
              <div className="grid grid-cols-3 gap-3 p-5">
                {longitudes.map(l => (
                  <div key={l.id} className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all
                    ${l.activo ? 'border-forest-200 bg-forest-50' : 'border-earth-100 bg-earth-50 opacity-50'}`}>
                    <span className="text-2xl font-display font-bold text-forest-700">{l.cms}</span>
                    <span className="text-xs text-earth-500 font-body">cm</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Info */}
          <div className="lg:col-span-2">
            <Card>
              <CardBody className="py-3">
                <p className="text-xs text-earth-500 font-body text-center">
                  Los grados y longitudes son globales del sistema. Para modificarlos contacta al administrador del sistema.
                </p>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* ══ MODAL VARIEDAD ══ */}
      <Modal
        open={modalVar}
        onClose={() => setModalVar(false)}
        title={editVar ? `Editar — ${editVar.nombre}` : 'Nueva Variedad'}
        size="lg"
      >
        <form onSubmit={handleSubmitVar} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nombre *" value={formVar.nombre} onChange={setVar('nombre')} required />
            <Input label="Nombre comercial" value={formVar.nombre_comercial} onChange={setVar('nombre_comercial')} />

            <Select label="Tipo de flor *" value={formVar.tipo_flor} onChange={setVar('tipo_flor')}>
              {TIPOS_FLOR.map(t => (
                <option key={t} value={t}>
                  {TIPO_COLOR[t].emoji} {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </Select>

            <Input
              label="Días al corte *"
              type="number" min="1" max="365"
              value={formVar.dias_al_corte}
              onChange={setVar('dias_al_corte')}
              required
            />

            {/* Color con picker */}
            <div>
              <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Color principal</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={formVar.color_principal || '#ff6b8a'}
                  onChange={e => setFormVar(f => ({ ...f, color_principal: e.target.value }))}
                  className="w-10 h-10 rounded-lg border border-earth-200 cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={formVar.color_principal}
                  onChange={setVar('color_principal')}
                  placeholder="Rojo intenso"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                    focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Color secundario</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={formVar.color_secundario || '#ffffff'}
                  onChange={e => setFormVar(f => ({ ...f, color_secundario: e.target.value }))}
                  className="w-10 h-10 rounded-lg border border-earth-200 cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={formVar.color_secundario}
                  onChange={setVar('color_secundario')}
                  placeholder="Bordes blancos"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                    focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">Descripción</label>
              <textarea
                value={formVar.descripcion}
                onChange={setVar('descripcion')}
                rows={2}
                placeholder="Características de la variedad..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                  focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent resize-none"
              />
            </div>
          </div>

          {/* Preview */}
          {formVar.nombre && (
            <div className="p-3 rounded-xl bg-earth-50 border border-earth-200">
              <p className="text-xs text-earth-500 mb-2 font-display font-medium">Vista previa:</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl border border-earth-200 shadow-sm"
                  style={{ backgroundColor: formVar.color_principal || '#e5d9c9' }} />
                <div>
                  <p className="font-display font-bold text-earth-900">{formVar.nombre}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <TipoBadge tipo={formVar.tipo_flor} />
                    <span className="text-xs text-forest-600 font-display font-semibold">{formVar.dias_al_corte} días al corte</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalVar(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">
              {editVar ? 'Guardar cambios' : 'Crear variedad'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ══ MODAL PRECIO ══ */}
      <Modal
        open={modalPrecio}
        onClose={() => setModalPrecio(false)}
        title={editPrecio ? 'Editar Precio' : 'Nuevo Precio'}
        size="md"
      >
        <form onSubmit={handleSubmitPrecio} className="space-y-4">
          <Select label="Variedad *" value={formPrecio.variedad_id} onChange={setPrecio('variedad_id')} required>
            <option value="">Seleccionar variedad...</option>
            {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Grado *" value={formPrecio.grado_id} onChange={setPrecio('grado_id')} required>
              <option value="">Seleccionar grado...</option>
              {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </Select>

            <Select label="Longitud *" value={formPrecio.longitud_id} onChange={setPrecio('longitud_id')} required>
              <option value="">Seleccionar longitud...</option>
              {longitudes.map(l => <option key={l.id} value={l.id}>{l.etiqueta}</option>)}
            </Select>
          </div>

          <div>
            <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
              Precio por tallo (USD) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-earth-500 font-display font-semibold">$</span>
              <input
                type="number" step="0.0001" min="0"
                value={formPrecio.precio}
                onChange={setPrecio('precio')}
                required
                placeholder="0.0000"
                className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-earth-200 text-sm font-body bg-white
                  focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent"
              />
            </div>
            {formPrecio.precio && (
              <p className="text-xs text-earth-500 mt-1">
                Por bonche de 25 tallos: <span className="font-display font-bold text-forest-700">
                  ${(parseFloat(formPrecio.precio) * 25).toFixed(2)}
                </span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Vigente desde *" type="date" value={formPrecio.vigente_desde} onChange={setPrecio('vigente_desde')} required />
            <Input label="Vigente hasta" type="date" value={formPrecio.vigente_hasta} onChange={setPrecio('vigente_hasta')} />
          </div>

          <p className="text-xs text-earth-400">
            Si "Vigente hasta" está vacío el precio no vence. Al crear un nuevo precio para la misma combinación, el anterior dejará de aplicar.
          </p>

          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalPrecio(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">
              {editPrecio ? 'Guardar precio' : 'Crear precio'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
