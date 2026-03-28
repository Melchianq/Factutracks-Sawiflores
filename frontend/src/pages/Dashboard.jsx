import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Package, Scissors, ShoppingCart, Calendar,
  TrendingUp, TrendingDown, Flower2, ChevronRight, AlertCircle, RefreshCw
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts'
import { format, subDays } from 'date-fns'
import { es } from 'date-fns/locale'
import api from '../api/client'
import useAuthStore from '../store/auth'
import useNotifStore from '../store/notificaciones'
import { Card, CardHeader, CardBody, PageLoader, StateBadge } from '../components/ui'

const COLORS = ['#2d855a','#f83a58','#f59e0b','#6366f1','#06b6d4','#84cc16','#ec4899','#14b8a6']

const CustomTooltip = ({ active, payload, label, prefix = '', suffix = '' }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-earth-200 rounded-xl shadow-lg px-3 py-2.5 text-xs font-body">
      {label && <p className="font-display font-semibold text-earth-700 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-display font-semibold">
          {p.name}: {prefix}{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}{suffix}
        </p>
      ))}
    </div>
  )
}

function KpiCard({ label, value, sub, icon: Icon, color = 'forest', trend, onClick, loading }) {
  const colors = {
    forest: { bg: 'bg-forest-50', icon: 'text-forest-600', ring: 'ring-forest-200' },
    bloom:  { bg: 'bg-bloom-50',  icon: 'text-bloom-600',  ring: 'ring-bloom-200'  },
    amber:  { bg: 'bg-amber-50',  icon: 'text-amber-600',  ring: 'ring-amber-200'  },
    blue:   { bg: 'bg-blue-50',   icon: 'text-blue-600',   ring: 'ring-blue-200'   },
    purple: { bg: 'bg-purple-50', icon: 'text-purple-600', ring: 'ring-purple-200' },
    teal:   { bg: 'bg-teal-50',   icon: 'text-teal-600',   ring: 'ring-teal-200'   },
  }
  const c = colors[color] || colors.forest
  return (
    <Card onClick={onClick}
      className={`fade-in transition-all ${onClick ? 'cursor-pointer hover:shadow-card-hover' : ''}`}>
      <CardBody className="flex items-start gap-4 py-4">
        <div className={`p-3 rounded-xl ${c.bg} ring-1 ${c.ring} shrink-0`}>
          {loading
            ? <div className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin opacity-40" />
            : <Icon size={20} className={c.icon} />
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-display font-bold text-earth-900 mt-0.5 leading-tight">
            {loading ? <span className="opacity-30">—</span> : value}
          </p>
          {sub && <p className="text-xs text-earth-500 mt-0.5 font-body">{sub}</p>}
          {trend !== undefined && !loading && (
            <div className={`flex items-center gap-1 mt-1 text-xs font-display font-semibold
              ${trend >= 0 ? 'text-forest-600' : 'text-bloom-600'}`}>
              {trend >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {Math.abs(trend)}% vs semana anterior
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

export default function Dashboard() {
  const { user }    = useAuthStore()
  const { alertas, total: totalAlertas, iniciarPolling } = useNotifStore()
  const navigate    = useNavigate()

  const [fincas,      setFincas]      = useState([])
  const [fincaId,     setFincaId]     = useState(user?.fincas?.[0] || '')
  const [loading,     setLoading]     = useState(true)
  const [refreshing,  setRefreshing]  = useState(false)
  const [lastUpdate,  setLastUpdate]  = useState(null)
  const [kpis,        setKpis]        = useState(null)
  const [pinches,     setPinches]     = useState([])
  const [prodChart,   setProdChart]   = useState([])
  const [stockChart,  setStockChart]  = useState([])
  const [ventasChart, setVentasChart] = useState([])
  const [cosechaHoy,  setCosechaHoy]  = useState([])
  const [ordActivas,  setOrdActivas]  = useState([])

  const hoy = format(new Date(), 'yyyy-MM-dd')

  const cargarDatos = useCallback(async (fId, isRefresh = false) => {
    if (!fId) return
    if (isRefresh) setRefreshing(true); else setLoading(true)

    const desde7  = format(subDays(new Date(), 7),  'yyyy-MM-dd')
    const desde30 = format(subDays(new Date(), 30), 'yyyy-MM-dd')

    const [kpiRes, pincheRes, prodRes, stockRes, ventasRes, cosechaRes, ordenRes] =
      await Promise.allSettled([
        api.get(`/reportes/dashboard/${fId}`),
        api.get(`/produccion/proyeccion-cosecha?finca_id=${fId}&dias=14`),
        api.get(`/reportes/produccion?finca_id=${fId}&fecha_desde=${desde7}&fecha_hasta=${hoy}`),
        api.get(`/bunches/stock-resumen?finca_id=${fId}`),
        api.get(`/reportes/ventas?fecha_desde=${desde30}&fecha_hasta=${hoy}`),
        api.get(`/produccion/cosechas/resumen-dia?finca_id=${fId}&fecha=${hoy}`),
        api.get(`/ventas/ordenes?finca_id=${fId}&estado=en_picking`),
      ])

    if (kpiRes.status     === 'fulfilled') setKpis(kpiRes.value.data)
    if (pincheRes.status  === 'fulfilled') setPinches(pincheRes.value.data)
    if (cosechaRes.status === 'fulfilled') setCosechaHoy(cosechaRes.value.data)
    if (ordenRes.status   === 'fulfilled') setOrdActivas(ordenRes.value.data)

    if (prodRes.status === 'fulfilled') {
      const agrupado = prodRes.value.data.reduce((acc, r) => {
        if (!acc[r.fecha]) acc[r.fecha] = { fecha: r.fecha, tallos: 0, descartados: 0 }
        acc[r.fecha].tallos      += parseInt(r.tallos_cosechados  || 0)
        acc[r.fecha].descartados += parseInt(r.tallos_descartados || 0)
        return acc
      }, {})
      setProdChart(Object.values(agrupado).sort((a,b) => a.fecha > b.fecha ? 1 : -1))
    }

    if (stockRes.status === 'fulfilled') {
      const grouped = stockRes.value.data.reduce((acc, r) => {
        if (!acc[r.variedad]) acc[r.variedad] = 0
        acc[r.variedad] += parseInt(r.total_bunches || 0)
        return acc
      }, {})
      setStockChart(
        Object.entries(grouped).sort((a,b) => b[1]-a[1]).slice(0,6)
          .map(([name, value]) => ({ name, value }))
      )
    }

    if (ventasRes.status === 'fulfilled') setVentasChart(ventasRes.value.data.por_canal || [])

    setLastUpdate(new Date())
    setLoading(false)
    setRefreshing(false)
  }, [hoy])

  useEffect(() => {
    api.get('/fincas').then(r => setFincas(r.data))
  }, [])

  useEffect(() => {
    if (fincaId) { cargarDatos(fincaId); iniciarPolling(fincaId) }
  }, [fincaId])

  const totalStockBunches = stockChart.reduce((s, r) => s + r.value, 0)
  const totalCosechaHoy   = cosechaHoy.reduce((s, r) => s + parseInt(r.total_tallos || 0), 0)
  const mermaHoy          = cosechaHoy.reduce((s, r) => s + parseInt(r.total_descartados || 0), 0)
  const pctMerma          = totalCosechaHoy > 0 ? ((mermaHoy / (totalCosechaHoy + mermaHoy)) * 100).toFixed(1) : 0
  const fechaHoy          = format(new Date(), "EEEE d 'de' MMMM", { locale: es })

  return (
    <div className="space-y-6 fade-in">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900 capitalize">{fechaHoy}</h1>
          <p className="text-earth-500 text-sm font-body mt-0.5">
            Bienvenido, <span className="font-semibold text-earth-700">{user?.nombre}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={fincaId} onChange={e => setFincaId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-earth-200 text-sm font-display bg-white focus:ring-2 focus:ring-forest-500 focus:outline-none">
            {fincas.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <button onClick={() => cargarDatos(fincaId, true)} disabled={refreshing}
            className="p-2 rounded-xl border border-earth-200 hover:bg-earth-50 transition-colors text-earth-500 disabled:opacity-50">
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Banner alertas */}
      {totalAlertas > 0 && (
        <button onClick={() => navigate('/notificaciones')}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors text-left">
          <AlertCircle size={18} className="text-amber-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-display font-semibold text-amber-800 text-sm">
              {totalAlertas} alerta{totalAlertas !== 1 ? 's' : ''} activa{totalAlertas !== 1 ? 's' : ''}
            </p>
            <p className="text-xs text-amber-600 font-body truncate">
              {alertas[0]?.titulo || 'Ver detalles en Notificaciones'}
            </p>
          </div>
          <ChevronRight size={16} className="text-amber-500 shrink-0" />
        </button>
      )}

      {/* KPIs fila 1 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Stock en frío"      value={totalStockBunches.toLocaleString()}
          sub="bunches disponibles"    icon={Package}      color="blue"   loading={loading} onClick={() => navigate('/bunches')} />
        <KpiCard label="Cosecha hoy"        value={totalCosechaHoy.toLocaleString()}
          sub={`${cosechaHoy.length} variedades`} icon={Scissors} color="forest" loading={loading} onClick={() => navigate('/produccion/cosechas')} />
        <KpiCard label="En picking"         value={ordActivas.length}
          sub="órdenes en proceso"     icon={ShoppingCart} color="amber"  loading={loading} onClick={() => navigate('/ventas/picking')} />
        <KpiCard label="Cosechas (14d)"     value={pinches.length}
          sub="camas proyectadas"      icon={Calendar}     color="purple" loading={loading} onClick={() => navigate('/produccion/proyeccion')} />
      </div>

      {/* KPIs fila 2 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Órdenes activas"    value={kpis?.ordenes_activas || 0}
          sub="confirmadas + picking"  icon={TrendingUp}   color="teal"   loading={loading} />
        <KpiCard label="Merma hoy"          value={`${pctMerma}%`}
          sub={`${mermaHoy} tallos`}   icon={TrendingDown} color="bloom"  loading={loading} />
        <KpiCard label="Variedades en stock" value={stockChart.length}
          sub="con stock en frío"      icon={Flower2}      color="forest" loading={loading} />
        <KpiCard label="Pinches esta semana" value={kpis?.pinches_proximos || 0}
          sub="próximos 7 días"        icon={Calendar}     color="amber"  loading={loading} />
      </div>

      {/* Gráficos fila 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Área — producción 7d */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-earth-900">Producción — últimos 7 días</h3>
              <p className="text-xs text-earth-500 font-body mt-0.5">Tallos cosechados vs descartados</p>
            </div>
            {prodChart.length > 0 && (
              <span className="text-xs font-display font-bold text-forest-600 bg-forest-50 px-2.5 py-1 rounded-lg border border-forest-200">
                {prodChart.reduce((s,r) => s + r.tallos, 0).toLocaleString()} total
              </span>
            )}
          </CardHeader>
          <CardBody className="pt-0">
            {loading ? <div className="h-48 flex items-center justify-center"><PageLoader /></div> :
             prodChart.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-earth-400 text-sm">Sin producción esta semana</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={prodChart} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gTallos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#2d855a" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#2d855a" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gDesc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#f83a58" stopOpacity={0.12}/>
                      <stop offset="95%" stopColor="#f83a58" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3ede4" />
                  <XAxis dataKey="fecha" tick={{ fontSize: 10, fontFamily: 'DM Sans' }} tickFormatter={v => v.slice(5)} />
                  <YAxis tick={{ fontSize: 10, fontFamily: 'DM Sans' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="tallos" name="Cosechados"
                    stroke="#2d855a" strokeWidth={2.5} fill="url(#gTallos)" dot={{ r: 3, fill: '#2d855a' }} />
                  <Area type="monotone" dataKey="descartados" name="Descartados"
                    stroke="#f83a58" strokeWidth={1.5} fill="url(#gDesc)" dot={{ r: 2, fill: '#f83a58' }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        {/* Donut — stock por variedad */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900">Stock en frío</h3>
            <p className="text-xs text-earth-500 font-body mt-0.5">Por variedad (bunches)</p>
          </CardHeader>
          <CardBody className="pt-0">
            {loading ? <div className="h-48 flex items-center justify-center"><PageLoader /></div> :
             stockChart.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-earth-400 text-sm">Sin stock en frío</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={stockChart} cx="50%" cy="50%" innerRadius={42} outerRadius={65}
                      dataKey="value" paddingAngle={2}>
                      {stockChart.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip suffix=" bunches" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {stockChart.map((s, i) => (
                    <div key={s.name} className="flex items-center gap-2 text-xs">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="flex-1 text-earth-700 font-body truncate">{s.name}</span>
                      <span className="font-display font-bold text-earth-900">{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Gráficos fila 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Barras — ventas por canal */}
        <Card>
          <CardHeader>
            <h3 className="font-display font-semibold text-earth-900">Ventas por canal</h3>
            <p className="text-xs text-earth-500 font-body mt-0.5">Últimos 30 días en USD</p>
          </CardHeader>
          <CardBody className="pt-0">
            {loading ? <div className="h-44 flex items-center justify-center"><PageLoader /></div> :
             ventasChart.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-earth-400 text-sm">Sin ventas en el período</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={ventasChart} layout="vertical" margin={{ top: 0, right: 10, left: 15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3ede4" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fontFamily: 'DM Sans' }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="canal" tick={{ fontSize: 10, fontFamily: 'DM Sans' }} width={80} />
                  <Tooltip content={<CustomTooltip prefix="$" />} />
                  <Bar dataKey="total_usd" name="Total USD" radius={[0,6,6,0]}>
                    {ventasChart.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        {/* Proyección cosecha */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-earth-900">Próximas cosechas</h3>
              <p className="text-xs text-earth-500 font-body mt-0.5">Proyección 14 días</p>
            </div>
            <button onClick={() => navigate('/produccion/proyeccion')}
              className="text-xs text-forest-600 hover:text-forest-800 font-display font-semibold flex items-center gap-1">
              Ver todo <ChevronRight size={12} />
            </button>
          </CardHeader>
          <CardBody className="p-0">
            {loading ? <div className="h-44 flex items-center justify-center"><PageLoader /></div> :
             pinches.length === 0 ? (
              <div className="flex items-center justify-center h-44 text-earth-400 text-sm">Sin cosechas proyectadas</div>
            ) : (
              <div className="divide-y divide-earth-50 max-h-56 overflow-y-auto scrollbar-thin">
                {pinches.slice(0, 8).map(p => (
                  <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      p.dias_restantes <= 0 ? 'bg-bloom-500 animate-pulse' :
                      p.dias_restantes <= 3 ? 'bg-amber-500' : 'bg-forest-400'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-display font-semibold text-earth-800 truncate">{p.variedad}</p>
                      <p className="text-xs text-earth-500">{p.bloque} — cama {p.cama}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-display font-bold ${
                        p.dias_restantes <= 0 ? 'text-bloom-600' :
                        p.dias_restantes <= 3 ? 'text-amber-600' : 'text-earth-500'}`}>
                        {p.dias_restantes <= 0 ? 'Hoy' : `${p.dias_restantes}d`}
                      </p>
                      {p.num_tallos_esperados && <p className="text-xs text-earth-400">~{p.num_tallos_esperados}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Tabla cosecha del día */}
      {cosechaHoy.length > 0 && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-earth-900">Cosecha de hoy por variedad</h3>
              <p className="text-xs text-earth-500 font-body mt-0.5">
                {totalCosechaHoy.toLocaleString()} tallos · {pctMerma}% merma
              </p>
            </div>
            <button onClick={() => navigate('/produccion/cosechas')}
              className="text-xs text-forest-600 font-display font-semibold flex items-center gap-1">
              Registrar <ChevronRight size={12} />
            </button>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Variedad','Cosechados','Descartados','Merma','Camas'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {cosechaHoy.map((c, i) => {
                  const merma = parseFloat(c.pct_merma || 0)
                  return (
                    <tr key={i} className="hover:bg-earth-50/50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color_principal || '#ccc' }} />
                          <span className="font-display font-semibold text-earth-900">{c.variedad}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-display font-bold text-forest-700">{parseInt(c.total_tallos).toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-earth-600">{c.total_descartados}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-earth-200 overflow-hidden">
                            <div className={`h-full rounded-full ${merma > 10 ? 'bg-bloom-500' : merma > 5 ? 'bg-amber-400' : 'bg-forest-400'}`}
                              style={{ width: `${Math.min(100, merma * 5)}%` }} />
                          </div>
                          <span className={`text-xs font-display font-bold ${merma > 10 ? 'text-bloom-600' : merma > 5 ? 'text-amber-600' : 'text-forest-600'}`}>
                            {merma.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-earth-600">{c.camas_cosechadas}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Órdenes en picking */}
      {ordActivas.length > 0 && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-earth-900">Órdenes en picking</h3>
              <p className="text-xs text-earth-500 font-body mt-0.5">{ordActivas.length} en proceso</p>
            </div>
            <button onClick={() => navigate('/ventas/picking')}
              className="text-xs text-forest-600 font-display font-semibold flex items-center gap-1">
              Ir a picking <ChevronRight size={12} />
            </button>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Orden','Cliente','Canal','Entrega','Total','Estado'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {ordActivas.slice(0, 5).map(o => (
                  <tr key={o.id} className="hover:bg-earth-50/50 cursor-pointer" onClick={() => navigate('/ventas/picking')}>
                    <td className="px-4 py-2.5 font-mono text-xs text-earth-500">{o.numero}</td>
                    <td className="px-4 py-2.5 font-display font-semibold text-earth-900">{o.cliente}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-earth-100 text-earth-700 text-xs font-display font-semibold capitalize">{o.canal}</span>
                    </td>
                    <td className="px-4 py-2.5 text-earth-600 text-xs">{o.fecha_entrega || '—'}</td>
                    <td className="px-4 py-2.5 font-display font-bold text-forest-700">
                      ${parseFloat(o.total).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-2.5"><StateBadge state={o.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {lastUpdate && (
        <p className="text-xs text-earth-400 text-center font-body pb-2">
          Última actualización: {format(lastUpdate, 'HH:mm:ss')}
          {refreshing && ' · actualizando...'}
        </p>
      )}
    </div>
  )
}
