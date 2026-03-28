import { useEffect, useState } from 'react'
import { format, subDays } from 'date-fns'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
         LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts'
import api from '../api/client'
import useAuthStore from '../store/auth'
import { Card, CardHeader, CardBody, PageLoader, Input } from '../components/ui'

const COLORS = ['#2d855a','#f83a58','#f59e0b','#6366f1','#06b6d4','#84cc16']

export default function Reportes() {
  const { user } = useAuthStore()
  const [fincas,    setFincas]    = useState([])
  const [fincaId,   setFincaId]   = useState(user?.fincas?.[0] || '')
  const [loading,   setLoading]   = useState(true)
  const [produccion,setProduccion]= useState([])
  const [ventas,    setVentas]    = useState({ por_canal: [], top_clientes: [] })
  const [kpis,      setKpis]      = useState([])

  const [rango, setRango] = useState({
    desde: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    hasta: format(new Date(), 'yyyy-MM-dd'),
  })

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
  }, [])

  useEffect(() => {
    if (!fincaId) return
    setLoading(true)
    Promise.all([
      api.get(`/reportes/produccion?finca_id=${fincaId}&fecha_desde=${rango.desde}&fecha_hasta=${rango.hasta}`),
      api.get(`/reportes/ventas?fecha_desde=${rango.desde}&fecha_hasta=${rango.hasta}`),
      api.get(`/reportes/kpis-camas?finca_id=${fincaId}&fecha_desde=${rango.desde}&fecha_hasta=${rango.hasta}`),
    ]).then(([p, v, k]) => {
      setProduccion(p.data)
      setVentas(v.data)
      setKpis(k.data)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [fincaId, rango])

  // Agrupar producción por variedad para el gráfico
  const prodPorVariedad = produccion.reduce((acc, row) => {
    const key = row.variedad
    if (!acc[key]) acc[key] = { variedad: key, tallos: 0, descartados: 0 }
    acc[key].tallos += parseInt(row.tallos_cosechados || 0)
    acc[key].descartados += parseInt(row.tallos_descartados || 0)
    return acc
  }, {})
  const prodChart = Object.values(prodPorVariedad).sort((a,b) => b.tallos - a.tallos).slice(0, 8)

  // Producción por fecha para línea de tiempo
  const prodPorFecha = produccion.reduce((acc, row) => {
    const key = row.fecha
    if (!acc[key]) acc[key] = { fecha: row.fecha, tallos: 0 }
    acc[key].tallos += parseInt(row.tallos_cosechados || 0)
    return acc
  }, {})
  const lineChart = Object.values(prodPorFecha).sort((a,b) => a.fecha > b.fecha ? 1 : -1)

  return (
    <div className="space-y-6 fade-in">
      {/* Header con filtros */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Reportes</h1>
          <p className="text-earth-500 text-sm font-body">Análisis de producción y ventas</p>
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <Input type="date" value={rango.desde} onChange={e => setRango(r => ({ ...r, desde: e.target.value }))} className="w-38" />
          <span className="text-earth-400 text-sm pb-2">—</span>
          <Input type="date" value={rango.hasta} onChange={e => setRango(r => ({ ...r, hasta: e.target.value }))} className="w-38" />
        </div>
      </div>

      {loading ? <PageLoader /> : (
        <div className="space-y-6">
          {/* Línea de tiempo de producción */}
          <Card>
            <CardHeader>
              <h3 className="font-display font-semibold text-earth-900">Producción diaria — Tallos cosechados</h3>
            </CardHeader>
            <CardBody>
              {lineChart.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={lineChart} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3ede4" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 10, fontFamily: 'DM Sans' }}
                      tickFormatter={v => v.slice(5)} />
                    <YAxis tick={{ fontSize: 10, fontFamily: 'DM Sans' }} />
                    <Tooltip
                      contentStyle={{ fontFamily: 'DM Sans', borderRadius: 12, border: '1px solid #e5d9c9', fontSize: 12 }}
                      formatter={v => [v.toLocaleString(), 'Tallos']}
                    />
                    <Line type="monotone" dataKey="tallos" stroke="#2d855a" strokeWidth={2.5}
                      dot={{ r: 3, fill: '#2d855a' }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-40 text-earth-400 text-sm">Sin datos de producción en el período</div>
              )}
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Producción por variedad */}
            <Card>
              <CardHeader>
                <h3 className="font-display font-semibold text-earth-900">Por variedad</h3>
              </CardHeader>
              <CardBody>
                {prodChart.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={prodChart} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3ede4" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10, fontFamily: 'DM Sans' }} />
                      <YAxis type="category" dataKey="variedad" tick={{ fontSize: 10, fontFamily: 'DM Sans' }} width={70} />
                      <Tooltip contentStyle={{ fontFamily: 'DM Sans', borderRadius: 12, border: '1px solid #e5d9c9', fontSize: 12 }}
                        formatter={v => [v.toLocaleString(), 'Tallos']} />
                      <Bar dataKey="tallos" fill="#2d855a" radius={[0,4,4,0]} />
                      <Bar dataKey="descartados" fill="#fca5a5" radius={[0,4,4,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-40 text-earth-400 text-sm">Sin datos</div>
                )}
              </CardBody>
            </Card>

            {/* Ventas por canal */}
            <Card>
              <CardHeader>
                <h3 className="font-display font-semibold text-earth-900">Ventas por canal</h3>
              </CardHeader>
              <CardBody>
                {ventas.por_canal?.length > 0 ? (
                  <div className="flex flex-col items-center">
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={ventas.por_canal} dataKey="total_usd" nameKey="canal"
                          cx="50%" cy="50%" outerRadius={70} innerRadius={35}>
                          {ventas.por_canal.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ fontFamily: 'DM Sans', borderRadius: 12, border: '1px solid #e5d9c9', fontSize: 12 }}
                          formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Total']} />
                        <Legend iconType="circle" iconSize={8}
                          formatter={v => <span style={{ fontFamily: 'DM Sans', fontSize: 11 }}>{v}</span>} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-40 text-earth-400 text-sm">Sin ventas en el período</div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Top clientes */}
          {ventas.top_clientes?.length > 0 && (
            <Card>
              <CardHeader><h3 className="font-display font-semibold text-earth-900">Top clientes</h3></CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-earth-100">
                      {['#','Cliente','Tipo','País','Órdenes','Total USD'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-earth-50">
                    {ventas.top_clientes.map((c, i) => (
                      <tr key={i} className="hover:bg-earth-50/50">
                        <td className="px-4 py-3 font-display font-bold text-earth-400 text-xs">{i + 1}</td>
                        <td className="px-4 py-3 font-display font-semibold text-earth-900">{c.cliente}</td>
                        <td className="px-4 py-3 text-earth-600 capitalize">{c.tipo}</td>
                        <td className="px-4 py-3 text-earth-600">{c.pais || '—'}</td>
                        <td className="px-4 py-3 text-earth-700">{c.ordenes}</td>
                        <td className="px-4 py-3 font-display font-bold text-forest-700">
                          ${parseFloat(c.total_usd).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* KPIs por cama */}
          {kpis.length > 0 && (
            <Card>
              <CardHeader><h3 className="font-display font-semibold text-earth-900">Productividad por cama</h3></CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-earth-100">
                      {['Bloque','Cama','Variedad','Tallos totales','Días cosechados','Tallos/planta'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-earth-50">
                    {kpis.slice(0, 20).map((k, i) => (
                      <tr key={i} className="hover:bg-earth-50/50">
                        <td className="px-4 py-3 text-earth-700">{k.bloque}</td>
                        <td className="px-4 py-3 font-mono text-xs text-earth-600">{k.cama}</td>
                        <td className="px-4 py-3 font-display font-medium text-earth-800">{k.variedad}</td>
                        <td className="px-4 py-3 font-display font-bold text-forest-700">{parseInt(k.tallos_totales).toLocaleString()}</td>
                        <td className="px-4 py-3 text-earth-600">{k.dias_cosechados}</td>
                        <td className="px-4 py-3 font-display font-semibold text-earth-800">{k.tallos_por_planta || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
