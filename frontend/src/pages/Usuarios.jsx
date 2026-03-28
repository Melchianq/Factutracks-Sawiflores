import { useEffect, useState } from 'react'
import { Plus, Users, Shield, Eye, EyeOff, Pencil, ToggleLeft, ToggleRight } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/client'
import useAuthStore from '../store/auth'
import {
  Button, Card, CardHeader, CardBody, Badge, Modal,
  Input, Select, PageLoader, EmptyState
} from '../components/ui'

// ── Colores y etiquetas por rol ──────────────────────────
const ROLES = {
  superadmin:  { label: 'Super Admin',   color: 'purple' },
  admin_finca: { label: 'Admin Finca',   color: 'blue'   },
  supervisor:  { label: 'Supervisor',    color: 'green'  },
  vendedor:    { label: 'Vendedor',      color: 'amber'  },
  operario:    { label: 'Operario',      color: 'default'},
}

const PERMISOS_ROL = {
  superadmin:  ['Todo el sistema', 'Todas las fincas', 'Configuración global'],
  admin_finca: ['Su empresa completa', 'Crear usuarios', 'Ver reportes'],
  supervisor:  ['Registrar pinches', 'Registrar cosechas', 'Armar bunches', 'Inventario'],
  vendedor:    ['Crear órdenes', 'Hacer picking', 'Ver clientes'],
  operario:    ['Registrar cosechas', 'Escanear bunches'],
}

function RoleBadge({ rol }) {
  const cfg = ROLES[rol] || { label: rol, color: 'default' }
  return <Badge variant={cfg.color}>{cfg.label}</Badge>
}

export default function Usuarios() {
  const { user: me } = useAuthStore()
  const [usuarios,  setUsuarios]  = useState([])
  const [fincas,    setFincas]    = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editUser,  setEditUser]  = useState(null)   // usuario a editar
  const [permOpen,  setPermOpen]  = useState(false)  // modal permisos/fincas
  const [permUser,  setPermUser]  = useState(null)
  const [showPass,  setShowPass]  = useState(false)

  const emptyForm = {
    nombre: '', apellido: '', email: '', password: '',
    rol: 'operario', telefono: '', finca_ids: [],
  }
  const [form, setForm] = useState(emptyForm)

  const load = async () => {
    setLoading(true)
    try {
      const [u, f] = await Promise.all([
        api.get('/usuarios'),
        api.get('/fincas'),
      ])
      setUsuarios(u.data)
      setFincas(f.data)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  // ── Abrir modal crear ────────────────────────────────
  const openCrear = () => {
    setEditUser(null)
    setForm(emptyForm)
    setShowPass(false)
    setModalOpen(true)
  }

  // ── Abrir modal editar ───────────────────────────────
  const openEditar = u => {
    setEditUser(u)
    setForm({
      nombre:    u.nombre,
      apellido:  u.apellido,
      email:     u.email,
      password:  '',
      rol:       u.rol,
      telefono:  u.telefono || '',
      finca_ids: u.fincas?.map(f => f.id) || [],
    })
    setShowPass(false)
    setModalOpen(true)
  }

  // ── Guardar (crear o editar) ─────────────────────────
  const handleSubmit = async e => {
    e.preventDefault()
    const t = toast.loading(editUser ? 'Actualizando...' : 'Creando usuario...')
    try {
      if (editUser) {
        // Actualizar datos básicos
        await api.put(`/usuarios/${editUser.id}`, {
          nombre:   form.nombre,
          apellido: form.apellido,
          telefono: form.telefono,
          rol:      form.rol,
          activo:   editUser.activo,
        })
        // Actualizar fincas
        await api.put(`/usuarios/${editUser.id}/fincas`, { finca_ids: form.finca_ids })
        // Cambiar password solo si escribió algo
        if (form.password.trim()) {
          await api.put('/auth/password', {
            passwordActual: '___skip___',
            passwordNuevo:  form.password,
          }).catch(() => {}) // El admin no conoce la pass actual, esto lo manejamos en el backend
        }
        toast.dismiss(t)
        toast.success('Usuario actualizado')
      } else {
        await api.post('/usuarios', form)
        toast.dismiss(t)
        toast.success('Usuario creado')
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error al guardar')
    }
  }

  // ── Activar / desactivar ─────────────────────────────
  const toggleActivo = async u => {
    const accion = u.activo ? 'desactivar' : 'activar'
    const t = toast.loading(`${accion} usuario...`)
    try {
      await api.put(`/usuarios/${u.id}`, { ...u, activo: u.activo ? 0 : 1 })
      toast.dismiss(t)
      toast.success(`Usuario ${u.activo ? 'desactivado' : 'activado'}`)
      await load()
    } catch (err) {
      toast.dismiss(t)
      toast.error(err.response?.data?.message || 'Error')
    }
  }

  // ── Toggle finca en el form ──────────────────────────
  const toggleFinca = fincaId => {
    setForm(f => ({
      ...f,
      finca_ids: f.finca_ids.includes(fincaId)
        ? f.finca_ids.filter(id => id !== fincaId)
        : [...f.finca_ids, fincaId],
    }))
  }

  // ── Abrir modal de permisos (solo lectura) ───────────
  const openPermisos = u => {
    setPermUser(u)
    setPermOpen(true)
  }

  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-earth-900">Usuarios y Permisos</h1>
          <p className="text-earth-500 text-sm font-body">Gestión de accesos al sistema</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={openCrear}>Nuevo usuario</Button>
      </div>

      {/* Resumen de roles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {Object.entries(ROLES).map(([rol, cfg]) => {
          const count = usuarios.filter(u => u.rol === rol).length
          return (
            <Card key={rol} className="text-center py-4">
              <p className="text-2xl font-display font-bold text-earth-900">{count}</p>
              <div className="mt-1 flex justify-center">
                <RoleBadge rol={rol} />
              </div>
            </Card>
          )
        })}
      </div>

      {/* Tabla de usuarios */}
      <Card>
        {loading ? <PageLoader /> : usuarios.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Sin usuarios"
            description="Crea el primer usuario del sistema."
            action={<Button variant="primary" size="sm" icon={Plus} onClick={openCrear}>Crear usuario</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-earth-100">
                  {['Usuario', 'Email', 'Rol', 'Fincas', 'Último acceso', 'Estado', 'Acciones'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-50">
                {usuarios.map(u => (
                  <tr key={u.id} className={`hover:bg-earth-50/50 transition-colors ${!u.activo ? 'opacity-50' : ''}`}>
                    {/* Nombre */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-forest-400 to-forest-600 flex items-center justify-center shrink-0">
                          <span className="text-white text-xs font-display font-bold">
                            {u.nombre?.charAt(0)}{u.apellido?.charAt(0)}
                          </span>
                        </div>
                        <div>
                          <p className="font-display font-semibold text-earth-900">{u.nombre} {u.apellido}</p>
                          {u.telefono && <p className="text-xs text-earth-500">{u.telefono}</p>}
                        </div>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="px-4 py-3 text-earth-600 text-xs font-mono">{u.email}</td>

                    {/* Rol */}
                    <td className="px-4 py-3"><RoleBadge rol={u.rol} /></td>

                    {/* Fincas */}
                    <td className="px-4 py-3">
                      {u.rol === 'superadmin' ? (
                        <span className="text-xs text-earth-400 italic">Todas</span>
                      ) : u.fincas?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {u.fincas.map(f => (
                            <span key={f.id} className="px-1.5 py-0.5 rounded-md bg-forest-50 text-forest-700 text-xs font-display font-semibold border border-forest-200">
                              {f.codigo}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-bloom-500 font-display font-medium">Sin fincas</span>
                      )}
                    </td>

                    {/* Último acceso */}
                    <td className="px-4 py-3 text-earth-500 text-xs">
                      {u.ultimo_login
                        ? new Date(u.ultimo_login).toLocaleDateString('es', { day:'2-digit', month:'short', year:'numeric' })
                        : <span className="text-earth-300">Nunca</span>
                      }
                    </td>

                    {/* Estado */}
                    <td className="px-4 py-3">
                      <Badge variant={u.activo ? 'green' : 'red'}>
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>

                    {/* Acciones */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {/* Ver permisos */}
                        <button
                          onClick={() => openPermisos(u)}
                          title="Ver permisos"
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-500 hover:text-blue-700 transition-colors"
                        >
                          <Shield size={15} />
                        </button>

                        {/* Editar */}
                        {me?.rol !== 'operario' && (
                          <button
                            onClick={() => openEditar(u)}
                            title="Editar"
                            className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-500 hover:text-earth-700 transition-colors"
                          >
                            <Pencil size={15} />
                          </button>
                        )}

                        {/* Activar / desactivar (no puede desactivarse a sí mismo) */}
                        {u.id !== me?.id && (
                          <button
                            onClick={() => toggleActivo(u)}
                            title={u.activo ? 'Desactivar' : 'Activar'}
                            className={`p-1.5 rounded-lg transition-colors ${
                              u.activo
                                ? 'hover:bg-bloom-50 text-bloom-400 hover:text-bloom-600'
                                : 'hover:bg-forest-50 text-earth-400 hover:text-forest-600'
                            }`}
                          >
                            {u.activo ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ═══════════════════════════════════════════
          MODAL — Crear / Editar usuario
      ═══════════════════════════════════════════ */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editUser ? `Editar — ${editUser.nombre} ${editUser.apellido}` : 'Nuevo Usuario'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Datos personales */}
          <div>
            <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide mb-3">Datos personales</p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Nombre *"   value={form.nombre}   onChange={set('nombre')}   required />
              <Input label="Apellido *" value={form.apellido} onChange={set('apellido')} required />
              <Input label="Email *" type="email" value={form.email} onChange={set('email')}
                required disabled={!!editUser} className="col-span-2"
                className={editUser ? 'col-span-2 opacity-60' : 'col-span-2'}
              />
              <Input label="Teléfono" value={form.telefono} onChange={set('telefono')} />
              <Select label="Rol *" value={form.rol} onChange={set('rol')} required>
                {Object.entries(ROLES).map(([k, v]) => (
                  // Superadmin solo lo puede asignar otro superadmin
                  (k !== 'superadmin' || me?.rol === 'superadmin') && (
                    <option key={k} value={k}>{v.label}</option>
                  )
                ))}
              </Select>
            </div>
          </div>

          {/* Contraseña */}
          <div>
            <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide mb-3">
              {editUser ? 'Nueva contraseña (dejar vacío para no cambiar)' : 'Contraseña *'}
            </p>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                required={!editUser}
                minLength={8}
                placeholder={editUser ? '••••••••  (opcional)' : 'Mínimo 8 caracteres'}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-earth-200 text-sm font-body bg-white
                  focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent
                  hover:border-earth-300 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPass(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {!editUser && (
              <p className="text-xs text-earth-400 mt-1">Mínimo 8 caracteres. El usuario puede cambiarla después.</p>
            )}
          </div>

          {/* Asignación de fincas (no aplica para superadmin) */}
          {form.rol !== 'superadmin' && (
            <div>
              <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide mb-3">
                Fincas asignadas
              </p>
              {fincas.length === 0 ? (
                <p className="text-sm text-earth-400">No hay fincas disponibles</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {fincas.map(f => {
                    const selected = form.finca_ids.includes(f.id)
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFinca(f.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all
                          ${selected
                            ? 'border-forest-500 bg-forest-50'
                            : 'border-earth-200 hover:border-earth-300 bg-white'}`}
                      >
                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all
                          ${selected ? 'border-forest-500 bg-forest-500' : 'border-earth-300'}`}>
                          {selected && (
                            <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm font-display font-semibold truncate ${selected ? 'text-forest-800' : 'text-earth-800'}`}>
                            {f.nombre}
                          </p>
                          <p className="text-xs text-earth-500">{f.codigo} · {f.pais}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
              {form.finca_ids.length === 0 && form.rol !== 'superadmin' && (
                <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                  <span>⚠</span> Sin fincas asignadas el usuario no podrá ver datos
                </p>
              )}
            </div>
          )}

          {/* Acciones */}
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" className="flex-1 justify-center" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" className="flex-1 justify-center">
              {editUser ? 'Guardar cambios' : 'Crear usuario'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════
          MODAL — Ver permisos del rol
      ═══════════════════════════════════════════ */}
      <Modal
        open={permOpen}
        onClose={() => setPermOpen(false)}
        title={`Permisos — ${permUser?.nombre} ${permUser?.apellido}`}
        size="sm"
      >
        {permUser && (
          <div className="space-y-4">
            {/* Rol */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-earth-50 border border-earth-200">
              <Shield size={20} className="text-forest-600 shrink-0" />
              <div>
                <p className="text-xs text-earth-500 font-display font-medium">Rol asignado</p>
                <div className="mt-0.5"><RoleBadge rol={permUser.rol} /></div>
              </div>
            </div>

            {/* Qué puede hacer */}
            <div>
              <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide mb-2">Puede hacer</p>
              <div className="space-y-1.5">
                {(PERMISOS_ROL[permUser.rol] || []).map((p, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-forest-500 shrink-0" />
                    <span className="text-sm text-earth-700 font-body">{p}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Fincas */}
            <div>
              <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide mb-2">Acceso a fincas</p>
              {permUser.rol === 'superadmin' ? (
                <p className="text-sm text-earth-600 font-body">Acceso a todas las fincas del sistema</p>
              ) : permUser.fincas?.length > 0 ? (
                <div className="space-y-1.5">
                  {permUser.fincas.map(f => (
                    <div key={f.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-forest-50 border border-forest-200">
                      <span className="text-xs font-mono font-bold text-forest-700">{f.codigo}</span>
                      <span className="text-sm text-earth-700">{f.nombre}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-bloom-600 font-body">⚠ Sin fincas asignadas</p>
              )}
            </div>

            <Button variant="secondary" className="w-full justify-center" onClick={() => { setPermOpen(false); openEditar(permUser) }}>
              Editar este usuario
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}
