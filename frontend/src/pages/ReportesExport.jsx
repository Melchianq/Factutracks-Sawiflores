import { useEffect, useState, useRef } from 'react'
import { Download, FileSpreadsheet, FileText, Filter,
         BarChart3, Scissors, Package, ShoppingCart, Flower2 } from 'lucide-react'
import * as XLSX from 'xlsx'
import { format, subDays } from 'date-fns'
import { es } from 'date-fns/locale'
import toast from 'react-hot-toast'
import api from '../api/client'
import useAuthStore from '../store/auth'
import { Button, Card, CardHeader, CardBody, Select, Input, PageLoader } from '../components/ui'

// ── Tipos de reporte disponibles ──────────────────────────
const REPORTES = [
  {
    id:          'produccion',
    label:       'Producción',
    descripcion: 'Tallos cosechados por variedad y fecha',
    icon:        Scissors,
    color:       'forest',
  },
  {
    id:          'inventario',
    label:       'Inventario de Bunches',
    descripcion: 'Stock actual en cuarto frío con todos los detalles',
    icon:        Package,
    color:       'blue',
  },
  {
    id:          'ventas',
    label:       'Ventas por Canal',
    descripcion: 'Órdenes y totales agrupados por canal de venta',
    icon:        ShoppingCart,
    color:       'amber',
  },
  {
    id:          'kpis',
    label:       'KPIs por Cama',
    descripcion: 'Productividad y rendimiento por cama de cultivo',
    icon:        BarChart3,
    color:       'purple',
  },
  {
    id:          'clientes',
    label:       'Top Clientes',
    descripcion: 'Ranking de clientes por volumen de compra',
    icon:        Flower2,
    color:       'bloom',
  },
]

// ── Colores para las cards ────────────────────────────────
const COLOR_MAP = {
  forest: { bg: 'bg-forest-50', border: 'border-forest-200', icon: 'text-forest-600', badge: 'bg-forest-100 text-forest-700' },
  blue:   { bg: 'bg-blue-50',   border: 'border-blue-200',   icon: 'text-blue-600',   badge: 'bg-blue-100 text-blue-700'   },
  amber:  { bg: 'bg-amber-50',  border: 'border-amber-200',  icon: 'text-amber-600',  badge: 'bg-amber-100 text-amber-700' },
  purple: { bg: 'bg-purple-50', border: 'border-purple-200', icon: 'text-purple-600', badge: 'bg-purple-100 text-purple-700'},
  bloom:  { bg: 'bg-pink-50',   border: 'border-pink-200',   icon: 'text-pink-600',   badge: 'bg-pink-100 text-pink-700'   },
}

export default function ReportesExport() {
  const { user } = useAuthStore()
  const [fincas,    setFincas]    = useState([])
  const [fincaId,   setFincaId]   = useState(user?.fincas?.[0] || '')
  const [reporte,   setReporte]   = useState(null)
  const [datos,     setDatos]     = useState([])
  const [loading,   setLoading]   = useState(false)
  const [generated, setGenerated] = useState(false)
  const printRef = useRef(null)

  const [filtros, setFiltros] = useState({
    fecha_desde: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    fecha_hasta: format(new Date(), 'yyyy-MM-dd'),
    estado:      '',
  })

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
  }, [])

  // ── Cargar datos del reporte ──────────────────────────
  const generarReporte = async () => {
    if (!reporte || !fincaId) return
    setLoading(true)
    setGenerated(false)
    try {
      let rows = []
      const { fecha_desde, fecha_hasta } = filtros

      switch (reporte) {
        case 'produccion': {
          const { data } = await api.get(
            `/reportes/produccion?finca_id=${fincaId}&fecha_desde=${fecha_desde}&fecha_hasta=${fecha_hasta}`
          )
          rows = data
          break
        }
        case 'inventario': {
          const params = new URLSearchParams({ finca_id: fincaId })
          if (filtros.estado) params.set('estado', filtros.estado)
          const { data } = await api.get(`/bunches?${params}`)
          rows = data
          break
        }
        case 'ventas': {
          const { data } = await api.get(
            `/reportes/ventas?fecha_desde=${fecha_desde}&fecha_hasta=${fecha_hasta}`
          )
          rows = data.por_canal || []
          break
        }
        case 'kpis': {
          const { data } = await api.get(
            `/reportes/kpis-camas?finca_id=${fincaId}&fecha_desde=${fecha_desde}&fecha_hasta=${fecha_hasta}`
          )
          rows = data
          break
        }
        case 'clientes': {
          const { data } = await api.get(
            `/reportes/ventas?fecha_desde=${fecha_desde}&fecha_hasta=${fecha_hasta}`
          )
          rows = data.top_clientes || []
          break
        }
      }

      setDatos(rows)
      setGenerated(true)
      toast.success(`${rows.length} registros cargados`)
    } catch {
      toast.error('Error al generar el reporte')
    } finally { setLoading(false) }
  }

  // ── Columnas según tipo de reporte ───────────────────
  const getColumnas = () => {
    switch (reporte) {
      case 'produccion': return [
        { key: 'fecha',              label: 'Fecha'              },
        { key: 'variedad',           label: 'Variedad'           },
        { key: 'tallos_cosechados',  label: 'Tallos Cosechados'  },
        { key: 'tallos_descartados', label: 'Tallos Descartados' },
        { key: 'pct_merma',          label: '% Merma'            },
      ]
      case 'inventario': return [
        { key: 'codigo_barras',  label: 'Código'       },
        { key: 'finca',         label: 'Finca'         },
        { key: 'variedad',      label: 'Variedad'      },
        { key: 'grado',         label: 'Grado'         },
        { key: 'longitud',      label: 'Longitud'      },
        { key: 'num_tallos',    label: 'Tallos'        },
        { key: 'fecha_corte',   label: 'Fecha Corte'   },
        { key: 'estado',        label: 'Estado'        },
      ]
      case 'ventas': return [
        { key: 'canal',    label: 'Canal'    },
        { key: 'ordenes',  label: 'Órdenes'  },
        { key: 'total_usd',label: 'Total USD'},
      ]
      case 'kpis': return [
        { key: 'bloque',           label: 'Bloque'          },
        { key: 'cama',             label: 'Cama'            },
        { key: 'variedad',         label: 'Variedad'        },
        { key: 'tallos_totales',   label: 'Tallos Totales'  },
        { key: 'dias_cosechados',  label: 'Días Cosechados' },
        { key: 'tallos_por_planta',label: 'Tallos/Planta'   },
      ]
      case 'clientes': return [
        { key: 'cliente',  label: 'Cliente'   },
        { key: 'tipo',     label: 'Tipo'      },
        { key: 'pais',     label: 'País'      },
        { key: 'ordenes',  label: 'Órdenes'   },
        { key: 'total_usd',label: 'Total USD' },
      ]
      default: return []
    }
  }

  // ── Exportar a Excel ──────────────────────────────────
  const exportarExcel = () => {
    if (!datos.length) return
    const columnas = getColumnas()
    const cfg = REPORTES.find(r => r.id === reporte)
    const finca = fincas.find(f => String(f.id) === String(fincaId))

    const wb = XLSX.utils.book_new()

    // ── Hoja de datos ──
    const wsData = [
      // Fila de título
      [`REPORTE: ${cfg?.label?.toUpperCase()} — ${finca?.nombre || ''}`],
      [`Período: ${filtros.fecha_desde} al ${filtros.fecha_hasta}`],
      [`Generado: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: es })}`],
      [], // Línea vacía
      // Encabezados
      columnas.map(c => c.label),
      // Datos
      ...datos.map(row => columnas.map(c => {
        const val = row[c.key]
        if (val === null || val === undefined) return ''
        if (c.key === 'total_usd' || c.key === 'precio') return parseFloat(val)
        if (c.key === 'pct_merma') return parseFloat(val || 0)
        return val
      }))
    ]

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    // Anchos de columna
    ws['!cols'] = columnas.map(() => ({ wch: 18 }))
    ws['!cols'][0] = { wch: 22 }

    // Estilos básicos del título (primera celda)
    if (ws['A1']) {
      ws['A1'].s = {
        font: { bold: true, sz: 14, color: { rgb: '1A5539' } },
        fill: { fgColor: { rgb: 'D9EDE0' } },
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, cfg?.label || 'Reporte')

    // ── Hoja de resumen ──
    const resumen = [
      ['RESUMEN'],
      ['Tipo de reporte', cfg?.label],
      ['Finca', finca?.nombre || 'Todas'],
      ['Período desde', filtros.fecha_desde],
      ['Período hasta', filtros.fecha_hasta],
      ['Total registros', datos.length],
      ['Generado el', format(new Date(), "dd/MM/yyyy HH:mm")],
    ]
    const wsResumen = XLSX.utils.aoa_to_sheet(resumen)
    wsResumen['!cols'] = [{ wch: 20 }, { wch: 30 }]
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen')

    // Nombre del archivo
    const nombreArchivo = `floricola-${reporte}-${finca?.codigo || 'all'}-${filtros.fecha_desde}-${filtros.fecha_hasta}.xlsx`
    XLSX.writeFile(wb, nombreArchivo)
    toast.success('Excel descargado correctamente')
  }

  // ── Exportar a PDF (ventana de impresión) ────────────
  const exportarPDF = () => {
    if (!datos.length) return
    const columnas = getColumnas()
    const cfg = REPORTES.find(r => r.id === reporte)
    const finca = fincas.find(f => String(f.id) === String(fincaId))

    const filas = datos.map(row =>
      `<tr>${columnas.map(c => `<td>${row[c.key] ?? '—'}</td>`).join('')}</tr>`
    ).join('')

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${cfg?.label} — Florícola</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: Arial, sans-serif; font-size: 11px; color: #111; padding: 20px; }
          .header { margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid #1a5539; }
          .header h1 { font-size: 18px; color: #1a5539; margin-bottom: 4px; }
          .header p  { font-size: 10px; color: #666; }
          .meta { display: flex; gap: 24px; margin-bottom: 12px; }
          .meta span { font-size: 10px; background: #f0f7f1; border: 1px solid #b4dbc2; padding: 3px 8px; border-radius: 4px; }
          table { width: 100%; border-collapse: collapse; }
          thead tr { background: #1a5539; color: white; }
          thead th { padding: 7px 8px; text-align: left; font-size: 10px; font-weight: bold; }
          tbody tr:nth-child(even) { background: #f9fafb; }
          tbody tr:hover { background: #f0f7f1; }
          tbody td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; font-size: 10px; }
          .footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 9px; color: #999; text-align: right; }
          .no-print { display: none; }
          @media print {
            @page { margin: 15mm; size: landscape; }
            body { padding: 0; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="padding:10px;background:#1a5539;color:white;text-align:center;margin-bottom:16px;">
          <strong>Vista previa del reporte</strong> &nbsp;
          <button onclick="window.print()" style="background:white;color:#1a5539;border:none;padding:5px 14px;border-radius:5px;font-weight:bold;cursor:pointer;">
            🖨️ Imprimir / Guardar PDF
          </button>
          &nbsp;
          <button onclick="window.close()" style="background:transparent;border:1px solid white;color:white;padding:5px 10px;border-radius:5px;cursor:pointer;">
            Cerrar
          </button>
        </div>

        <div class="header">
          <h1>🌹 ${cfg?.label} — Florícola</h1>
          <p>Sistema de Gestión Multi-Finca</p>
        </div>

        <div class="meta">
          <span>📍 Finca: <strong>${finca?.nombre || 'Todas'}</strong></span>
          <span>📅 Período: <strong>${filtros.fecha_desde}</strong> al <strong>${filtros.fecha_hasta}</strong></span>
          <span>📊 Registros: <strong>${datos.length}</strong></span>
          <span>🕐 Generado: <strong>${format(new Date(), "dd/MM/yyyy HH:mm")}</strong></span>
        </div>

        <table>
          <thead>
            <tr>${columnas.map(c => `<th>${c.label}</th>`).join('')}</tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>

        <div class="footer">
          Florícola — Sistema de Gestión Multi-Finca · Generado el ${format(new Date(), "dd 'de' MMMM yyyy, HH:mm", { locale: es })}
        </div>
      </body>
      </html>
    `

    const ventana = window.open('', '_blank', 'width=1100,height=700')
    ventana.document.write(html)
    ventana.document.close()
    ventana.onload = () => setTimeout(() => ventana.print(), 300)
    toast.success('Abriendo vista de impresión...')
  }

  const columnas = getColumnas()
  const finca = fincas.find(f => String(f.id) === String(fincaId))

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Reportes Exportables</h1>
          <p className="text-earth-500 text-sm font-body">Genera y descarga reportes en Excel o PDF</p>
        </div>
        {generated && datos.length > 0 && (
          <div className="flex gap-2">
            <Button variant="secondary" icon={FileSpreadsheet} onClick={exportarExcel}>
              Descargar Excel
            </Button>
            <Button variant="secondary" icon={FileText} onClick={exportarPDF}>
              Ver / Imprimir PDF
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Panel izquierdo: configuración ── */}
        <div className="space-y-4">

          {/* Selección de tipo */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900 text-sm">Tipo de reporte</h3>
            </CardHeader>
            <CardBody className="p-2 space-y-1">
              {REPORTES.map(r => {
                const cfg = COLOR_MAP[r.color]
                const Icon = r.icon
                const selected = reporte === r.id
                return (
                  <button key={r.id} onClick={() => { setReporte(r.id); setGenerated(false); setDatos([]) }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all border-2
                      ${selected ? `${cfg.bg} ${cfg.border}` : 'border-transparent hover:bg-earth-50'}`}>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${selected ? cfg.bg : 'bg-earth-100'}`}>
                      <Icon size={16} className={selected ? cfg.icon : 'text-earth-500'} />
                    </div>
                    <div className="min-w-0">
                      <p className={`font-display font-semibold text-sm ${selected ? 'text-earth-900' : 'text-earth-700'}`}>
                        {r.label}
                      </p>
                      <p className="text-xs text-earth-500 font-body truncate">{r.descripcion}</p>
                    </div>
                  </button>
                )
              })}
            </CardBody>
          </Card>

          {/* Filtros */}
          {reporte && (
            <Card>
              <CardHeader>
                <h3 className="font-display font-semibold text-earth-900 text-sm flex items-center gap-2">
                  <Filter size={14} /> Filtros
                </h3>
              </CardHeader>
              <CardBody className="space-y-3">
                <Select label="Finca" value={fincaId} onChange={e => setFincaId(e.target.value)}>
                  {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                </Select>

                {reporte !== 'inventario' && (
                  <>
                    <Input label="Desde" type="date" value={filtros.fecha_desde}
                      onChange={e => setFiltros(f => ({ ...f, fecha_desde: e.target.value }))} />
                    <Input label="Hasta" type="date" value={filtros.fecha_hasta}
                      onChange={e => setFiltros(f => ({ ...f, fecha_hasta: e.target.value }))} />
                  </>
                )}

                {reporte === 'inventario' && (
                  <Select label="Estado" value={filtros.estado}
                    onChange={e => setFiltros(f => ({ ...f, estado: e.target.value }))}>
                    <option value="">Todos</option>
                    <option value="en_frio">En frío</option>
                    <option value="reservado">Reservado</option>
                    <option value="vendido">Vendido</option>
                    <option value="despachado">Despachado</option>
                  </Select>
                )}

                <Button variant="primary" className="w-full justify-center"
                  onClick={generarReporte} loading={loading}>
                  Generar reporte
                </Button>
              </CardBody>
            </Card>
          )}
        </div>

        {/* ── Panel derecho: vista previa ── */}
        <div className="lg:col-span-2">
          {!reporte ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <BarChart3 size={48} className="text-earth-300 mb-4" />
                  <p className="font-display font-semibold text-earth-600 text-lg">Selecciona un tipo de reporte</p>
                  <p className="text-earth-400 text-sm mt-1">Elige el reporte y configura los filtros para comenzar</p>
                </div>
              </CardBody>
            </Card>
          ) : loading ? (
            <Card><PageLoader /></Card>
          ) : !generated ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  {(() => { const r = REPORTES.find(x => x.id === reporte); const Icon = r?.icon; return Icon ? <Icon size={40} className="text-earth-300 mb-4" /> : null })()}
                  <p className="font-display font-semibold text-earth-600 text-lg">
                    {REPORTES.find(r => r.id === reporte)?.label}
                  </p>
                  <p className="text-earth-400 text-sm mt-1">
                    {REPORTES.find(r => r.id === reporte)?.descripcion}
                  </p>
                  <p className="text-earth-400 text-xs mt-3">Presiona "Generar reporte" para cargar los datos</p>
                </div>
              </CardBody>
            </Card>
          ) : datos.length === 0 ? (
            <Card>
              <CardBody>
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="font-display font-semibold text-earth-600">Sin datos en el período</p>
                  <p className="text-earth-400 text-sm mt-1">Ajusta los filtros e intenta nuevamente</p>
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              {/* Header con info y botones */}
              <CardHeader>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="font-display font-semibold text-earth-900">
                      {REPORTES.find(r => r.id === reporte)?.label}
                    </h3>
                    <p className="text-xs text-earth-500 mt-0.5">
                      {finca?.nombre} · {datos.length} registros
                      {reporte !== 'inventario' && ` · ${filtros.fecha_desde} → ${filtros.fecha_hasta}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={exportarExcel}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs font-display font-semibold hover:bg-green-100 transition-colors">
                      <FileSpreadsheet size={13} /> Excel
                    </button>
                    <button onClick={exportarPDF}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-display font-semibold hover:bg-red-100 transition-colors">
                      <FileText size={13} /> PDF
                    </button>
                  </div>
                </div>
              </CardHeader>

              {/* Tabla de datos */}
              <div ref={printRef} className="overflow-x-auto max-h-[500px] overflow-y-auto scrollbar-thin">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b border-earth-100">
                      {columnas.map(c => (
                        <th key={c.key} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide whitespace-nowrap">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-earth-50">
                    {datos.map((row, i) => (
                      <tr key={i} className="hover:bg-earth-50/50 transition-colors">
                        {columnas.map(c => (
                          <td key={c.key} className="px-4 py-2.5 text-earth-700 text-sm whitespace-nowrap">
                            {c.key === 'total_usd' || c.key === 'precio'
                              ? `$${parseFloat(row[c.key] || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                              : c.key === 'pct_merma'
                              ? `${parseFloat(row[c.key] || 0).toFixed(1)}%`
                              : c.key === 'tallos_totales' || c.key === 'tallos_cosechados'
                              ? parseInt(row[c.key] || 0).toLocaleString()
                              : row[c.key] ?? '—'
                            }
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totales para reportes numéricos */}
              {(reporte === 'produccion' || reporte === 'kpis') && datos.length > 0 && (
                <div className="px-4 py-3 bg-forest-50 border-t-2 border-forest-200 flex gap-6">
                  {reporte === 'produccion' && (
                    <>
                      <div>
                        <p className="text-xs text-earth-500 font-display font-medium">Total cosechados</p>
                        <p className="font-display font-bold text-forest-700">
                          {datos.reduce((s, r) => s + parseInt(r.tallos_cosechados || 0), 0).toLocaleString()} tallos
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-earth-500 font-display font-medium">Total descartados</p>
                        <p className="font-display font-bold text-bloom-600">
                          {datos.reduce((s, r) => s + parseInt(r.tallos_descartados || 0), 0).toLocaleString()} tallos
                        </p>
                      </div>
                    </>
                  )}
                  {reporte === 'kpis' && (
                    <div>
                      <p className="text-xs text-earth-500 font-display font-medium">Total producción</p>
                      <p className="font-display font-bold text-forest-700">
                        {datos.reduce((s, r) => s + parseInt(r.tallos_totales || 0), 0).toLocaleString()} tallos
                      </p>
                    </div>
                  )}
                  {reporte === 'ventas' && (
                    <div>
                      <p className="text-xs text-earth-500 font-display font-medium">Total ventas</p>
                      <p className="font-display font-bold text-forest-700">
                        ${datos.reduce((s, r) => s + parseFloat(r.total_usd || 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
