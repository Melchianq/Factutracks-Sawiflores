import { useEffect, useState } from 'react'
import { Plus, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/client'
import { Button, Card, Modal, Input, Select, PageLoader, EmptyState, Badge } from '../../components/ui'

const TIPOS = { broker:'Broker', exportadora:'Exportadora', mercado_local:'Mercado local', online:'Online', floreria:'Floristería', otro:'Otro' }

export default function Clientes() {
  const [clientes,  setClientes]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    nombre:'', razon_social:'', ruc_tax_id:'', tipo:'broker',
    pais:'', ciudad:'', email:'', telefono:'', contacto_nombre:'', credito_dias:0,
  })

  const load = () => {
    setLoading(true)
    api.get('/ventas/clientes').then(r => setClientes(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleSubmit = async e => {
    e.preventDefault()
    const t = toast.loading('Guardando cliente...')
    try {
      await api.post('/ventas/clientes', form)
      toast.dismiss(t)
      toast.success('Cliente creado')
      setModalOpen(false)
      setForm({ nombre:'', razon_social:'', ruc_tax_id:'', tipo:'broker', pais:'', ciudad:'', email:'', telefono:'', contacto_nombre:'', credito_dias:0 })
      load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al guardar')
    }
  }

  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Clientes</h1>
          <p className="text-earth-500 text-sm font-body">Directorio de compradores</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>Nuevo cliente</Button>
      </div>

      <Card>
        {loading ? <PageLoader /> : clientes.length === 0 ? (
          <EmptyState icon={Users} title="Sin clientes" description="Agrega el primer cliente para comenzar." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Nombre','Tipo','País','Contacto','Email','Crédito'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {clientes.map(c => (
                  <tr key={c.id} className="hover:bg-earth-50/50">
                    <td className="px-4 py-3">
                      <p className="font-display font-semibold text-earth-900">{c.nombre}</p>
                      {c.razon_social && <p className="text-xs text-earth-500">{c.razon_social}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="default">{TIPOS[c.tipo] || c.tipo}</Badge>
                    </td>
                    <td className="px-4 py-3 text-earth-600">{c.pais || '—'}</td>
                    <td className="px-4 py-3 text-earth-600">{c.contacto_nombre || '—'}</td>
                    <td className="px-4 py-3 text-earth-600">{c.email || '—'}</td>
                    <td className="px-4 py-3">
                      {c.credito_dias > 0
                        ? <Badge variant="amber">{c.credito_dias} días</Badge>
                        : <span className="text-earth-400 text-xs">Contado</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nuevo Cliente" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nombre comercial *" value={form.nombre} onChange={set('nombre')} required className="col-span-2" />
            <Input label="Razón social" value={form.razon_social} onChange={set('razon_social')} />
            <Input label="RUC / Tax ID" value={form.ruc_tax_id} onChange={set('ruc_tax_id')} />
            <Select label="Tipo *" value={form.tipo} onChange={set('tipo')}>
              {Object.entries(TIPOS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Input label="País" value={form.pais} onChange={set('pais')} />
            <Input label="Ciudad" value={form.ciudad} onChange={set('ciudad')} />
            <Input label="Contacto" value={form.contacto_nombre} onChange={set('contacto_nombre')} />
            <Input label="Teléfono" value={form.telefono} onChange={set('telefono')} />
            <Input label="Email" type="email" value={form.email} onChange={set('email')} />
            <Input label="Días de crédito" type="number" min="0" value={form.credito_dias} onChange={set('credito_dias')} />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">Guardar cliente</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
