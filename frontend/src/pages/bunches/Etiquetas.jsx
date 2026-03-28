import { useEffect, useState, useRef } from 'react'
import { Printer, Search, Plus, Minus, Settings, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import api from '../../api/client'
import useAuthStore from '../../store/auth'
import { Button, Card, CardHeader, CardBody, Select, Input, PageLoader } from '../../components/ui'

// ── Configuraciones de tamaño de etiqueta ─────────────────
const FORMATOS = {
  termica_58: {
    label:  'Térmica 58mm',
    width:  '58mm',
    height: '40mm',
    cols:   1,
    fontSize: { title: '11pt', sub: '8pt', code: '7pt', barcode: '13pt' },
  },
  termica_80: {
    label:  'Térmica 80mm',
    width:  '80mm',
    height: '50mm',
    cols:   1,
    fontSize: { title: '13pt', sub: '9pt', code: '8pt', barcode: '14pt' },
  },
  a4_2x4: {
    label:  'A4 — 2×4 (8 etiquetas)',
    width:  '94mm',
    height: '65mm',
    cols:   2,
    fontSize: { title: '12pt', sub: '9pt', code: '8pt', barcode: '14pt' },
  },
  a4_3x6: {
    label:  'A4 — 3×6 (18 etiquetas)',
    width:  '62mm',
    height: '42mm',
    cols:   3,
    fontSize: { title: '9pt', sub: '7pt', code: '6pt', barcode: '11pt' },
  },
}

// ── Componente de una etiqueta individual ─────────────────
function Etiqueta({ bunch, formato, empresa }) {
  const fmt = FORMATOS[formato]

  // Generar barras ASCII para simular código de barras visual
  // Usamos el texto del código con font especial de barras
  const codigoCorto = bunch.codigo_barras?.split('-').slice(-1)[0] || ''

  return (
    <div className="etiqueta" style={{
      width:          fmt.width,
      height:         fmt.height,
      border:         '1px solid #333',
      padding:        '3mm',
      boxSizing:      'border-box',
      display:        'flex',
      flexDirection:  'column',
      justifyContent: 'space-between',
      fontFamily:     'Arial, sans-serif',
      pageBreakInside:'avoid',
      background:     '#fff',
      overflow:       'hidden',
    }}>
      {/* Header — empresa y finca */}
      <div style={{ borderBottom: '1px solid #ccc', paddingBottom: '1.5mm', marginBottom: '1.5mm', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 'bold', fontSize: fmt.fontSize.sub, color: '#1a5539' }}>
          🌹 {empresa || 'Florícola'}
        </span>
        <span style={{ fontSize: fmt.fontSize.code, color: '#666' }}>
          {bunch.finca_codigo}
        </span>
      </div>

      {/* Variedad — dato principal */}
      <div style={{ textAlign: 'center', margin: '1mm 0' }}>
        <div style={{ fontSize: fmt.fontSize.title, fontWeight: 'bold', color: '#111', lineHeight: 1.1 }}>
          {bunch.variedad}
        </div>
      </div>

      {/* Atributos — grado, longitud, tallos */}
      <div style={{ display: 'flex', justifyContent: 'space-around', margin: '1mm 0' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: fmt.fontSize.code, color: '#666', textTransform: 'uppercase' }}>Grado</div>
          <div style={{ fontSize: fmt.fontSize.sub, fontWeight: 'bold', color: '#1a5539' }}>{bunch.grado}</div>
        </div>
        <div style={{ width: '1px', background: '#eee' }} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: fmt.fontSize.code, color: '#666', textTransform: 'uppercase' }}>Longitud</div>
          <div style={{ fontSize: fmt.fontSize.sub, fontWeight: 'bold', color: '#1a5539' }}>{bunch.longitud}</div>
        </div>
        <div style={{ width: '1px', background: '#eee' }} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: fmt.fontSize.code, color: '#666', textTransform: 'uppercase' }}>Tallos</div>
          <div style={{ fontSize: fmt.fontSize.sub, fontWeight: 'bold', color: '#111' }}>{bunch.num_tallos}</div>
        </div>
      </div>

      {/* Código de barras visual — usando fuente */}
      <div style={{ textAlign: 'center', margin: '1mm 0', background: '#f9f9f9', borderRadius: '1mm', padding: '1mm' }}>
        {/* Barras simuladas con caracteres */}
        <div style={{
          fontFamily:    '"Libre Barcode 128", "Libre Barcode 39", monospace',
          fontSize:      fmt.fontSize.barcode,
          letterSpacing: '0',
          lineHeight:    '1',
          color:         '#000',
        }}>
          {bunch.codigo_barras}
        </div>
        <div style={{ fontSize: fmt.fontSize.code, color: '#555', marginTop: '0.5mm', fontFamily: 'monospace', letterSpacing: '0.5px' }}>
          {bunch.codigo_barras}
        </div>
      </div>

      {/* Footer — fecha y finca */}
      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #eee', paddingTop: '1mm' }}>
        <span style={{ fontSize: fmt.fontSize.code, color: '#888' }}>
          Corte: {bunch.fecha_corte}
        </span>
        <span style={{ fontSize: fmt.fontSize.code, color: '#888' }}>
          {bunch.finca}
        </span>
      </div>
    </div>
  )
}

// ── Página principal ──────────────────────────────────────
export default function Etiquetas() {
  const { user } = useAuthStore()
  const [fincas,     setFincas]     = useState([])
  const [fincaId,    setFincaId]    = useState(user?.fincas?.[0] || '')
  const [variedades, setVariedades] = useState([])
  const [grados,     setGrados]     = useState([])
  const [longitudes, setLongitudes] = useState([])
  const [bunches,    setBunches]    = useState([])
  const [loading,    setLoading]    = useState(false)
  const [empresa,    setEmpresa]    = useState('')

  // Configuración de impresión
  const [formato,    setFormato]    = useState('termica_58')
  const [copias,     setCopias]     = useState(1)

  // Filtros para buscar bunches
  const [filtros, setFiltros] = useState({
    variedad_id: '', grado_id: '', longitud_id: '',
    fecha_desde: format(new Date(), 'yyyy-MM-dd'),
    fecha_hasta: format(new Date(), 'yyyy-MM-dd'),
    estado: 'en_frio',
  })

  // Bunches seleccionados para imprimir
  const [seleccionados, setSeleccionados] = useState([])

  const printRef = useRef(null)

  useEffect(() => {
    api.get('/fincas').then(r => {
      setFincas(r.data)
      if (r.data[0]) setEmpresa(r.data[0].empresa || '')
    })
    api.get('/catalogo/variedades').then(r => setVariedades(r.data))
    api.get('/catalogo/grados').then(r => setGrados(r.data))
    api.get('/catalogo/longitudes').then(r => setLongitudes(r.data))
  }, [])

  // Buscar bunches
  const buscar = async () => {
    if (!fincaId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({ finca_id: fincaId, ...filtros })
      // Limpiar params vacíos
      for (const [k, v] of [...params]) { if (!v) params.delete(k) }
      const { data } = await api.get(`/bunches?${params}`)
      setBunches(data)
      setSeleccionados([])
      if (data.length === 0) toast('Sin bunches con esos filtros', { icon: 'ℹ️' })
    } catch {
      toast.error('Error al buscar bunches')
    } finally { setLoading(false) }
  }

  // Seleccionar / deseleccionar
  const toggleBunch = id => {
    setSeleccionados(s =>
      s.includes(id) ? s.filter(x => x !== id) : [...s, id]
    )
  }

  const toggleTodos = () => {
    if (seleccionados.length === bunches.length) {
      setSeleccionados([])
    } else {
      setSeleccionados(bunches.map(b => b.id))
    }
  }

  // Bunches a imprimir (con copias)
  const bunchesParaImprimir = bunches
    .filter(b => seleccionados.includes(b.id))
    .flatMap(b => Array(copias).fill(b))

  // Imprimir
  const imprimir = () => {
    if (!bunchesParaImprimir.length) {
      toast.error('Selecciona al menos un bunch para imprimir')
      return
    }

    const fmt = FORMATOS[formato]

    // Construir el HTML de impresión
    const estilosImpresion = `
      @import url('https://fonts.googleapis.com/css2?family=Libre+Barcode+128&display=swap');

      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: white; }

      .grid {
        display: grid;
        grid-template-columns: repeat(${fmt.cols}, ${fmt.width});
        gap: ${fmt.cols > 1 ? '3mm' : '2mm'};
        padding: ${fmt.cols > 1 ? '5mm' : '2mm'};
      }

      @media print {
        @page {
          size: ${fmt.cols === 1 ? fmt.width + ' auto' : 'A4'};
          margin: ${fmt.cols === 1 ? '2mm' : '8mm'};
        }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .no-print { display: none !important; }
      }
    `

    const etiquetasHTML = bunchesParaImprimir.map(b => `
      <div style="
        width: ${fmt.width};
        height: ${fmt.height};
        border: 1px solid #333;
        padding: 3mm;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-family: Arial, sans-serif;
        page-break-inside: avoid;
        background: #fff;
        overflow: hidden;
      ">
        <div style="border-bottom: 1px solid #ccc; padding-bottom: 1.5mm; margin-bottom: 1.5mm; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: bold; font-size: ${fmt.fontSize.sub}; color: #1a5539;">🌹 ${empresa || 'Florícola'}</span>
          <span style="font-size: ${fmt.fontSize.code}; color: #666;">${b.finca_codigo}</span>
        </div>

        <div style="text-align: center; margin: 1mm 0;">
          <div style="font-size: ${fmt.fontSize.title}; font-weight: bold; color: #111; line-height: 1.1;">${b.variedad}</div>
        </div>

        <div style="display: flex; justify-content: space-around; margin: 1mm 0;">
          <div style="text-align: center;">
            <div style="font-size: ${fmt.fontSize.code}; color: #666; text-transform: uppercase;">Grado</div>
            <div style="font-size: ${fmt.fontSize.sub}; font-weight: bold; color: #1a5539;">${b.grado}</div>
          </div>
          <div style="width: 1px; background: #eee;"></div>
          <div style="text-align: center;">
            <div style="font-size: ${fmt.fontSize.code}; color: #666; text-transform: uppercase;">Longitud</div>
            <div style="font-size: ${fmt.fontSize.sub}; font-weight: bold; color: #1a5539;">${b.longitud}</div>
          </div>
          <div style="width: 1px; background: #eee;"></div>
          <div style="text-align: center;">
            <div style="font-size: ${fmt.fontSize.code}; color: #666; text-transform: uppercase;">Tallos</div>
            <div style="font-size: ${fmt.fontSize.sub}; font-weight: bold; color: #111;">${b.num_tallos}</div>
          </div>
        </div>

        <div style="text-align: center; margin: 1mm 0; background: #f9f9f9; border-radius: 1mm; padding: 1mm;">
          <div style="font-family: 'Libre Barcode 128', monospace; font-size: ${fmt.fontSize.barcode}; line-height: 1; color: #000;">
            ${b.codigo_barras}
          </div>
          <div style="font-size: ${fmt.fontSize.code}; color: #555; margin-top: 0.5mm; font-family: monospace; letter-spacing: 0.5px;">
            ${b.codigo_barras}
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; border-top: 1px solid #eee; padding-top: 1mm;">
          <span style="font-size: ${fmt.fontSize.code}; color: #888;">Corte: ${b.fecha_corte}</span>
          <span style="font-size: ${fmt.fontSize.code}; color: #888;">${b.finca}</span>
        </div>
      </div>
    `).join('')

    // Abrir ventana de impresión
    const ventana = window.open('', '_blank', 'width=800,height=600')
    ventana.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <title>Etiquetas Bunches — ${format(new Date(), 'dd/MM/yyyy')}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+128&display=swap" rel="stylesheet">
          <style>${estilosImpresion}</style>
        </head>
        <body>
          <div class="no-print" style="padding: 10px; background: #1a5539; color: white; text-align: center; font-family: Arial;">
            <strong>Vista previa de etiquetas</strong> — 
            ${bunchesParaImprimir.length} etiqueta(s) listas para imprimir
            &nbsp;&nbsp;
            <button onclick="window.print()" style="background: white; color: #1a5539; border: none; padding: 6px 16px; border-radius: 6px; font-weight: bold; cursor: pointer;">
              🖨️ Imprimir
            </button>
            &nbsp;
            <button onclick="window.close()" style="background: transparent; color: white; border: 1px solid white; padding: 6px 12px; border-radius: 6px; cursor: pointer;">
              Cerrar
            </button>
          </div>
          <div class="grid">
            ${etiquetasHTML}
          </div>
        </body>
      </html>
    `)
    ventana.document.close()

    // Esperar a que cargue la fuente y luego imprimir
    ventana.onload = () => {
      setTimeout(() => ventana.print(), 800)
    }

    toast.success(`${bunchesParaImprimir.length} etiquetas enviadas a impresión`)
  }

  const set = field => e => setFiltros(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Impresión de Etiquetas</h1>
          <p className="text-earth-500 text-sm font-body">Genera etiquetas para impresoras térmicas o PDF</p>
        </div>
        <Button
          variant="primary"
          icon={Printer}
          onClick={imprimir}
          disabled={seleccionados.length === 0}
        >
          Imprimir {seleccionados.length > 0 ? `(${seleccionados.length * copias})` : ''}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Panel izquierdo: configuración + filtros ── */}
        <div className="space-y-4">

          {/* Configuración de impresión */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
                <Settings size={15} /> Configuración
              </h3>
            </CardHeader>
            <CardBody className="space-y-4">
              <Select
                label="Formato de etiqueta"
                value={formato}
                onChange={e => setFormato(e.target.value)}
              >
                {Object.entries(FORMATOS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </Select>

              {/* Copias por bunch */}
              <div>
                <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">
                  Copias por bunch
                </label>
                <div className="flex items-center gap-3">
                  <button onClick={() => setCopias(c => Math.max(1, c - 1))}
                    className="w-9 h-9 rounded-xl border border-earth-200 flex items-center justify-center hover:bg-earth-100 transition-colors">
                    <Minus size={14} />
                  </button>
                  <span className="font-display font-bold text-xl text-earth-900 w-8 text-center">{copias}</span>
                  <button onClick={() => setCopias(c => Math.min(10, c + 1))}
                    className="w-9 h-9 rounded-xl border border-earth-200 flex items-center justify-center hover:bg-earth-100 transition-colors">
                    <Plus size={14} />
                  </button>
                </div>
                <p className="text-xs text-earth-400 mt-1">Total a imprimir: {seleccionados.length * copias} etiquetas</p>
              </div>

              {/* Info del formato */}
              <div className="p-3 rounded-xl bg-forest-50 border border-forest-200 text-xs text-forest-700 font-body space-y-1">
                <p className="font-display font-semibold">Formato seleccionado:</p>
                <p>📏 {FORMATOS[formato].width} × {FORMATOS[formato].height}</p>
                <p>📄 {FORMATOS[formato].cols === 1 ? 'Rollo continuo' : `${FORMATOS[formato].cols} columnas en A4`}</p>
                {formato.startsWith('termica') && (
                  <p>🖨️ Compatible con impresoras Zebra, TSC, Bixolon</p>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Filtros de búsqueda */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900 flex items-center gap-2">
                <Search size={15} /> Buscar bunches
              </h3>
            </CardHeader>
            <CardBody className="space-y-3">
              <Select label="Finca" value={fincaId} onChange={e => setFincaId(e.target.value)}>
                {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </Select>

              <Select label="Estado" value={filtros.estado} onChange={set('estado')}>
                <option value="">Todos</option>
                <option value="en_frio">En frío</option>
                <option value="reservado">Reservado</option>
                <option value="vendido">Vendido</option>
              </Select>

              <Select label="Variedad" value={filtros.variedad_id} onChange={set('variedad_id')}>
                <option value="">Todas</option>
                {variedades.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
              </Select>

              <Select label="Grado" value={filtros.grado_id} onChange={set('grado_id')}>
                <option value="">Todos</option>
                {grados.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
              </Select>

              <Select label="Longitud" value={filtros.longitud_id} onChange={set('longitud_id')}>
                <option value="">Todas</option>
                {longitudes.map(l => <option key={l.id} value={l.id}>{l.etiqueta}</option>)}
              </Select>

              <Input label="Fecha desde" type="date" value={filtros.fecha_desde} onChange={set('fecha_desde')} />
              <Input label="Fecha hasta" type="date" value={filtros.fecha_hasta} onChange={set('fecha_hasta')} />

              <Button variant="primary" className="w-full justify-center" onClick={buscar} loading={loading}>
                Buscar
              </Button>
            </CardBody>
          </Card>
        </div>

        {/* ── Panel derecho: lista + preview ── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Lista de bunches */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-earth-900">
                Bunches encontrados
                {bunches.length > 0 && (
                  <span className="ml-2 text-xs text-earth-500 font-body font-normal">({bunches.length} resultados)</span>
                )}
              </h3>
              {bunches.length > 0 && (
                <button onClick={toggleTodos}
                  className="text-xs font-display font-semibold text-forest-600 hover:text-forest-800 transition-colors">
                  {seleccionados.length === bunches.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
                </button>
              )}
            </CardHeader>

            {loading ? <PageLoader /> : bunches.length === 0 ? (
              <CardBody>
                <div className="text-center py-10 text-earth-400">
                  <Printer size={36} className="mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-display font-medium">Usa los filtros para buscar bunches</p>
                </div>
              </CardBody>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto scrollbar-thin">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b border-earth-100">
                      <th className="px-3 py-2.5 w-10">
                        <input type="checkbox"
                          checked={seleccionados.length === bunches.length && bunches.length > 0}
                          onChange={toggleTodos}
                          className="rounded border-earth-300 text-forest-600 focus:ring-forest-500"
                        />
                      </th>
                      {['Código','Variedad','Grado','Long.','Tallos','Corte'].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-earth-50">
                    {bunches.map(b => {
                      const sel = seleccionados.includes(b.id)
                      return (
                        <tr key={b.id}
                          onClick={() => toggleBunch(b.id)}
                          className={`cursor-pointer transition-colors ${sel ? 'bg-forest-50' : 'hover:bg-earth-50/50'}`}>
                          <td className="px-3 py-2.5">
                            <input type="checkbox" checked={sel} onChange={() => {}}
                              className="rounded border-earth-300 text-forest-600 focus:ring-forest-500" />
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-earth-500 truncate max-w-[120px]">{b.codigo_barras}</td>
                          <td className="px-3 py-2.5 font-display font-semibold text-earth-900">{b.variedad}</td>
                          <td className="px-3 py-2.5 text-earth-700">{b.grado}</td>
                          <td className="px-3 py-2.5 text-earth-700">{b.longitud}</td>
                          <td className="px-3 py-2.5 font-display font-bold text-earth-900">{b.num_tallos}</td>
                          <td className="px-3 py-2.5 text-earth-500 text-xs">{b.fecha_corte}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Preview de etiqueta */}
          {seleccionados.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-display font-semibold text-earth-900">
                  Vista previa — {FORMATOS[formato].label}
                </h3>
              </CardHeader>
              <CardBody>
                <div className="flex flex-wrap gap-3 justify-center py-2">
                  {bunches
                    .filter(b => seleccionados.includes(b.id))
                    .slice(0, 4)
                    .map(b => (
                      <div key={b.id} style={{ transform: 'scale(0.85)', transformOrigin: 'top left' }}>
                        <Etiqueta bunch={b} formato={formato} empresa={empresa} />
                      </div>
                    ))
                  }
                  {seleccionados.length > 4 && (
                    <div className="flex items-center justify-center w-24 h-16 rounded-xl bg-earth-100 text-earth-500 text-sm font-display font-semibold">
                      +{seleccionados.length - 4} más
                    </div>
                  )}
                </div>

                {/* Instrucciones de impresión */}
                <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-body">
                  <p className="font-display font-semibold mb-1">💡 Cómo imprimir:</p>
                  <ul className="space-y-0.5 list-disc list-inside">
                    {formato.startsWith('termica') ? (
                      <>
                        <li>Selecciona tu impresora térmica en el diálogo de impresión</li>
                        <li>Ajusta el tamaño del papel a <strong>{FORMATOS[formato].width} × {FORMATOS[formato].height}</strong></li>
                        <li>Desactiva márgenes o ponlos en mínimo</li>
                        <li>Activa "Ajustar al área de impresión"</li>
                      </>
                    ) : (
                      <>
                        <li>Se imprimirán <strong>{FORMATOS[formato].cols} columnas</strong> en hoja A4</li>
                        <li>Usa papel de etiquetas A4 compatible</li>
                        <li>Selecciona "Tamaño real" (sin escalar) en el diálogo</li>
                        <li>Puedes guardar como PDF con Ctrl+P → "Guardar como PDF"</li>
                      </>
                    )}
                  </ul>
                </div>

                <Button
                  variant="primary"
                  icon={Printer}
                  className="w-full justify-center mt-4"
                  onClick={imprimir}
                >
                  Imprimir {seleccionados.length * copias} etiqueta{seleccionados.length * copias !== 1 ? 's' : ''}
                </Button>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
