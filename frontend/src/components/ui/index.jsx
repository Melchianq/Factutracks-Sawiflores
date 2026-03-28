// ═══════════════════════════════════════════
//  BUTTON
// ═══════════════════════════════════════════
export function Button({
  children, onClick, type = 'button',
  variant = 'primary', size = 'md',
  loading = false, disabled = false,
  className = '', icon: Icon,
}) {
  const base = 'inline-flex items-center gap-2 font-display font-semibold rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1'

  const variants = {
    primary:   'bg-forest-600 text-white hover:bg-forest-700 focus:ring-forest-500 shadow-sm hover:shadow-md',
    secondary: 'bg-white text-earth-800 border border-earth-200 hover:bg-earth-50 focus:ring-earth-300 shadow-card',
    danger:    'bg-bloom-600 text-white hover:bg-bloom-700 focus:ring-bloom-400 shadow-sm',
    ghost:     'text-earth-600 hover:bg-earth-100 hover:text-earth-900 focus:ring-earth-300',
    success:   'bg-forest-500 text-white hover:bg-forest-600 focus:ring-forest-400 shadow-sm',
  }

  const sizes = {
    sm:  'px-3 py-1.5 text-sm',
    md:  'px-4 py-2.5 text-sm',
    lg:  'px-6 py-3 text-base',
    xl:  'px-8 py-4 text-lg',
    icon:'p-2.5',
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${disabled || loading ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      {loading
        ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        : Icon && <Icon size={16} />
      }
      {children}
    </button>
  )
}

// ═══════════════════════════════════════════
//  CARD
// ═══════════════════════════════════════════
export function Card({ children, className = '', onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl shadow-card border border-earth-100 ${onClick ? 'cursor-pointer hover:shadow-card-hover transition-shadow' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

export function CardHeader({ children, className = '' }) {
  return <div className={`px-6 py-4 border-b border-earth-100 ${className}`}>{children}</div>
}

export function CardBody({ children, className = '' }) {
  return <div className={`px-6 py-4 ${className}`}>{children}</div>
}

// ═══════════════════════════════════════════
//  BADGE
// ═══════════════════════════════════════════
export function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default:  'bg-earth-100 text-earth-700',
    green:    'bg-forest-100 text-forest-700',
    red:      'bg-bloom-100 text-bloom-700',
    amber:    'bg-amber-100 text-amber-700',
    blue:     'bg-blue-100 text-blue-700',
    purple:   'bg-purple-100 text-purple-700',
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-display font-semibold ${variants[variant] || variant} ${className}`}>
      {children}
    </span>
  )
}

// Badge de estado automático
export function StateBadge({ state }) {
  const map = {
    en_frio:    ['blue',   'En frío'],
    reservado:  ['amber',  'Reservado'],
    vendido:    ['green',  'Vendido'],
    despachado: ['purple', 'Despachado'],
    baja:       ['red',    'Baja'],
    borrador:   ['default','Borrador'],
    confirmada: ['blue',   'Confirmada'],
    en_picking: ['amber',  'En picking'],
    lista:      ['green',  'Lista'],
    despachada: ['purple', 'Despachada'],
    facturada:  ['green',  'Facturada'],
    cancelada:  ['red',    'Cancelada'],
  }
  const [variant, label] = map[state] || ['default', state]
  return <Badge variant={variant}>{label}</Badge>
}

// ═══════════════════════════════════════════
//  SPINNER
// ═══════════════════════════════════════════
export function Spinner({ size = 'md', className = '' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' }
  return (
    <div className={`${sizes[size]} border-3 border-forest-200 border-t-forest-600 rounded-full animate-spin ${className}`}
         style={{ borderWidth: 3 }} />
  )
}

export function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <Spinner size="lg" className="mx-auto mb-3" />
        <p className="text-sm text-earth-500 font-body">Cargando...</p>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════
//  MODAL
// ═══════════════════════════════════════════
export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-earth-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-xl w-full ${sizes[size]} fade-in`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-earth-100">
          <h3 className="font-display font-semibold text-earth-900">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-earth-100 transition-colors text-earth-500">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════
//  INPUT / SELECT
// ═══════════════════════════════════════════
export function Input({ label, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">{label}</label>}
      <input
        {...props}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-body bg-white
          focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent transition-all
          ${error ? 'border-bloom-400 bg-bloom-50' : 'border-earth-200 hover:border-earth-300'}`}
      />
      {error && <p className="mt-1 text-xs text-bloom-600">{error}</p>}
    </div>
  )
}

export function Select({ label, error, children, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="block text-sm font-display font-medium text-earth-700 mb-1.5">{label}</label>}
      <select
        {...props}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-body bg-white
          focus:outline-none focus:ring-2 focus:ring-forest-500 focus:border-transparent transition-all
          ${error ? 'border-bloom-400' : 'border-earth-200 hover:border-earth-300'}`}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-bloom-600">{error}</p>}
    </div>
  )
}

// ═══════════════════════════════════════════
//  STAT CARD (para dashboard)
// ═══════════════════════════════════════════
export function StatCard({ label, value, sub, icon: Icon, color = 'forest', trend }) {
  const colors = {
    forest: 'bg-forest-50 text-forest-600',
    bloom:  'bg-bloom-50  text-bloom-600',
    amber:  'bg-amber-50  text-amber-600',
    blue:   'bg-blue-50   text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
  }
  return (
    <Card className="fade-in">
      <CardBody className="flex items-start gap-4">
        <div className={`p-3 rounded-xl ${colors[color]}`}>
          {Icon && <Icon size={22} />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-display font-semibold text-earth-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-display font-bold text-earth-900 mt-0.5">{value}</p>
          {sub && <p className="text-xs text-earth-500 mt-0.5">{sub}</p>}
          {trend !== undefined && (
            <p className={`text-xs font-semibold mt-1 ${trend >= 0 ? 'text-forest-600' : 'text-bloom-600'}`}>
              {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% vs semana anterior
            </p>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

// ═══════════════════════════════════════════
//  EMPTY STATE
// ═══════════════════════════════════════════
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-16">
      {Icon && <div className="inline-flex p-4 rounded-2xl bg-earth-100 mb-4"><Icon size={32} className="text-earth-400" /></div>}
      <h3 className="font-display font-semibold text-earth-800 mb-1">{title}</h3>
      <p className="text-sm text-earth-500 mb-4">{description}</p>
      {action}
    </div>
  )
}
