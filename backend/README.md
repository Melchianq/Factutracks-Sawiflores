# 🌹 Florícola API — Backend

API REST para el sistema de gestión florícola multi-finca.

## Stack
- **Node.js** + **Express**
- **MySQL** (mysql2 con connection pool)
- **JWT** (access token 8h + refresh token 7d)
- Roles: `superadmin | admin_finca | supervisor | vendedor | operario`

---

## ⚙️ Instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# → Editar .env con tu DB y secretos JWT

# 3. Crear la base de datos
mysql -u root -p < floricola_schema.sql

# 4. Desarrollo (con hot reload)
npm run dev

# 5. Producción
npm start
```

---

## 📡 Endpoints — Referencia Completa

### 🔐 Auth `/api/auth`
| Método | Ruta | Rol | Descripción |
|--------|------|-----|-------------|
| POST | `/auth/login` | Público | Login, retorna accessToken + refreshToken |
| POST | `/auth/refresh` | Público | Renueva accessToken con refreshToken |
| POST | `/auth/logout` | Auth | Cierra sesión, revoca tokens |
| GET  | `/auth/perfil` | Auth | Datos del usuario logueado + fincas |
| PUT  | `/auth/password` | Auth | Cambiar contraseña |

**Login request:**
```json
{ "email": "admin@finca.com", "password": "mi_password" }
```
**Login response:**
```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": { "id": 1, "nombre": "Juan", "rol": "admin_finca", "fincas": [1, 2] }
}
```

---

### 🗂️ Catálogo `/api/catalogo`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET  | `/catalogo/variedades` | Listar variedades de la empresa |
| POST | `/catalogo/variedades` | Crear variedad |
| GET  | `/catalogo/grados` | Listar grados (Fancy, Select, etc.) |
| GET  | `/catalogo/longitudes` | Listar longitudes (40cm, 50cm...) |
| GET  | `/catalogo/precios` | Precios vigentes por variedad/grado/longitud |
| POST | `/catalogo/precios` | Crear precio |

---

### 👥 Usuarios `/api/usuarios`
| Método | Ruta | Rol | Descripción |
|--------|------|-----|-------------|
| GET  | `/usuarios` | admin+ | Listar usuarios de la empresa |
| POST | `/usuarios` | admin+ | Crear usuario |
| PUT  | `/usuarios/:id/fincas` | admin+ | Asignar fincas al usuario |

---

### 🏢 Fincas y Estructura `/api/fincas`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET  | `/fincas` | Listar fincas accesibles |
| GET  | `/fincas/:id` | Detalle de finca |
| POST | `/fincas` | Crear finca |
| PUT  | `/fincas/:id` | Actualizar finca |
| GET  | `/fincas/:fincaId/bloques` | Listar bloques |
| POST | `/fincas/:fincaId/bloques` | Crear bloque |
| PUT  | `/bloques/:id` | Actualizar bloque |
| GET  | `/bloques/:bloqueId/camas` | Listar camas del bloque |
| GET  | `/camas/:id` | Detalle de cama |
| POST | `/bloques/:bloqueId/camas` | Crear cama |
| PUT  | `/camas/:id` | Actualizar cama |

---

### 🌱 Producción `/api/produccion`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET  | `/produccion/pinches` | Listar pinches (filtros: finca_id, fecha_desde, fecha_hasta) |
| POST | `/produccion/pinches` | Registrar pinch → calcula fecha esperada automáticamente |
| GET  | `/produccion/proyeccion-cosecha` | Proyección de cosecha próximos N días |
| GET  | `/produccion/cosechas` | Listar cosechas |
| POST | `/produccion/cosechas` | Registrar cosecha → vincula a pinch automáticamente |
| GET  | `/produccion/cosechas/resumen-dia` | Resumen de cosecha del día por variedad |

**Registrar cosecha:**
```json
{
  "cama_id": 5,
  "variedad_id": 1,
  "fecha_cosecha": "2026-03-23",
  "tallos_cosechados": 280,
  "tallos_descartados": 12,
  "motivo_descarte": "Botón deforme"
}
```

---

### 💐 Bunches `/api/bunches`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET  | `/bunches` | Listar bunches (filtros: estado, variedad, grado, finca) |
| GET  | `/bunches/stock-resumen` | Resumen de stock en frío agrupado |
| GET  | `/bunches/scan/:codigo_barras` | **Escanear** — buscar por código de barras |
| POST | `/bunches` | Armar 1 bunch → genera código automáticamente |
| POST | `/bunches/masivo` | Armar N bunches del mismo tipo |
| PUT  | `/bunches/:id/baja` | Dar de baja un bunch |
| GET  | `/bunches/:id/historial` | Historial de movimientos del bunch |

**Código generado automáticamente:**
```
ECU01-FREED-20260323-F-60-000001
 │      │       │     │   │    └── Secuencial del día
 │      │       │     │   └─────── Longitud (60cm)
 │      │       │     └─────────── Grado (Fancy)
 │      │       └───────────────── Fecha de corte
 │      └───────────────────────── Variedad (Freedom)
 └──────────────────────────────── Código de finca
```

---

### 📦 Inventario Físico
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/inventarios` | Iniciar sesión de inventario |
| POST | `/inventarios/escanear` | Escanear bunch en inventario activo |
| PUT  | `/inventarios/:id/cerrar` | Cerrar inventario → genera resumen |

---

### 🛒 Ventas `/api/ventas`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET  | `/ventas/clientes` | Listar clientes |
| POST | `/ventas/clientes` | Crear cliente |
| PUT  | `/ventas/clientes/:id` | Actualizar cliente |
| GET  | `/ventas/ordenes` | Listar órdenes (filtros: estado, canal, finca, fechas) |
| GET  | `/ventas/ordenes/:id` | Detalle de orden + items + bunches asignados |
| POST | `/ventas/ordenes` | Crear orden de venta |
| PUT  | `/ventas/ordenes/:id/estado` | Cambiar estado de orden |
| POST | `/ventas/picking` | **Escanear bunch** → asignar a orden (picking) |
| POST | `/ventas/cajas` | Empacar bunches en caja |

**Flujo de picking:**
```json
POST /api/ventas/picking
{ "orden_id": 42, "codigo_barras": "ECU01-FREED-20260323-F-60-000001" }
```

---

### 📊 Reportes `/api/reportes`
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/reportes/dashboard/:fincaId` | KPIs del día: stock, cosecha, órdenes activas |
| GET | `/reportes/produccion` | Producción por variedad y fecha |
| GET | `/reportes/ventas` | Ventas por canal y top clientes |
| GET | `/reportes/kpis-camas` | Productividad por cama (tallos/planta) |

---

## 🔒 Headers requeridos
```
Authorization: Bearer <accessToken>
Content-Type: application/json
```

## 🔄 Estados de un Bunch
```
en_frio → reservado → vendido → despachado
                 ↘ baja (en cualquier punto)
```

## 📋 Estados de una Orden
```
borrador → confirmada → en_picking → lista → despachada → facturada
                                                    ↘ cancelada
```
