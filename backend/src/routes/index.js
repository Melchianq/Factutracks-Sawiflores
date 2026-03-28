const express  = require('express');
const { body } = require('express-validator');

const { authMiddleware, fincaAccess } = require('../middleware/auth');
const { roles }       = require('../middleware/roles');
const { validate }    = require('../middleware/errorHandler');

const authCtrl       = require('../controllers/auth.controller');
const fincasCtrl     = require('../controllers/fincas.controller');
const prodCtrl       = require('../controllers/produccion.controller');
const bunchesCtrl    = require('../controllers/bunches.controller');
const ordenesCtrl    = require('../controllers/ordenes.controller');
const reportesCtrl      = require('../controllers/reportes.controller');
const notifCtrl         = require('../controllers/notificaciones.controller');
const suscCtrl          = require('../controllers/suscripciones.controller');

const r = express.Router();

// ══════════════════════════════════════════════════════════
//  AUTH  /api/auth
// ══════════════════════════════════════════════════════════
r.post('/auth/login',
  body('email').isEmail(),
  body('password').notEmpty(),
  validate,
  authCtrl.login
);
r.post('/auth/refresh',   body('refreshToken').notEmpty(), validate, authCtrl.refresh);
r.post('/auth/logout',    authMiddleware, authCtrl.logout);
r.get ('/auth/perfil',    authMiddleware, authCtrl.perfil);
r.put ('/auth/password',  authMiddleware,
  body('passwordActual').notEmpty(),
  body('passwordNuevo').isLength({ min: 8 }),
  validate,
  authCtrl.cambiarPassword
);

// ══════════════════════════════════════════════════════════
//  CATÁLOGO  /api/catalogo
// ══════════════════════════════════════════════════════════
const { pool } = require('../config/database');

// Variedades
r.get('/catalogo/variedades', authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM variedades WHERE (empresa_id IS NULL OR empresa_id = ?) AND activo = 1 ORDER BY nombre`,
      [req.user.empresaId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

r.post('/catalogo/variedades', authMiddleware, roles('superadmin','admin_finca'),
  body('nombre').notEmpty(),
  body('dias_al_corte').isInt({ min: 1 }),
  validate,
  async (req, res, next) => {
    try {
      const { nombre, nombre_comercial, tipo_flor, color_principal, color_secundario,
              dias_al_corte, descripcion, imagen_url } = req.body;
      const [result] = await pool.query(
        `INSERT INTO variedades (empresa_id, nombre, nombre_comercial, tipo_flor, color_principal,
                                  color_secundario, dias_al_corte, descripcion, imagen_url)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [req.user.empresaId, nombre, nombre_comercial || null, tipo_flor || 'rosa',
         color_principal || null, color_secundario || null, dias_al_corte,
         descripcion || null, imagen_url || null]
      );
      res.status(201).json({ id: result.insertId, message: 'Variedad creada' });
    } catch (e) { next(e); }
  }
);

// Grados
r.get('/catalogo/grados', authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(`SELECT * FROM grados WHERE activo = 1 ORDER BY orden`);
    res.json(rows);
  } catch (e) { next(e); }
});

// Longitudes
r.get('/catalogo/longitudes', authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(`SELECT * FROM longitudes WHERE activo = 1 ORDER BY cms`);
    res.json(rows);
  } catch (e) { next(e); }
});

r.put('/catalogo/variedades/:id', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const { nombre, nombre_comercial, tipo_flor, color_principal,
            color_secundario, dias_al_corte, descripcion, activo } = req.body;
    await pool.query(
      `UPDATE variedades SET nombre=?, nombre_comercial=?, tipo_flor=?, color_principal=?,
              color_secundario=?, dias_al_corte=?, descripcion=?, activo=?
       WHERE id=? AND (empresa_id=? OR empresa_id IS NULL)`,
      [nombre, nombre_comercial||null, tipo_flor, color_principal||null,
       color_secundario||null, dias_al_corte, descripcion||null, activo??1,
       req.params.id, req.user.empresaId]
    );
    res.json({ message: 'Variedad actualizada' });
  } catch (e) { next(e); }
});

r.put('/catalogo/precios/:id', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const { variedad_id, grado_id, longitud_id, precio, vigente_desde, vigente_hasta } = req.body;
    await pool.query(
      `UPDATE precios_catalogo SET variedad_id=?, grado_id=?, longitud_id=?,
              precio=?, vigente_desde=?, vigente_hasta=?
       WHERE id=? AND empresa_id=?`,
      [variedad_id, grado_id, longitud_id, precio, vigente_desde,
       vigente_hasta||null, req.params.id, req.user.empresaId]
    );
    res.json({ message: 'Precio actualizado' });
  } catch (e) { next(e); }
});

// Precios catálogo
r.get('/catalogo/precios', authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT pc.*, v.nombre AS variedad, g.nombre AS grado, l.etiqueta AS longitud
       FROM precios_catalogo pc
       JOIN variedades v ON v.id = pc.variedad_id
       JOIN grados g ON g.id = pc.grado_id
       JOIN longitudes l ON l.id = pc.longitud_id
       WHERE pc.empresa_id = ? AND (pc.vigente_hasta IS NULL OR pc.vigente_hasta >= CURDATE())
       ORDER BY v.nombre, g.orden, l.cms`,
      [req.user.empresaId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

r.post('/catalogo/precios', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const { variedad_id, grado_id, longitud_id, precio, vigente_desde, vigente_hasta } = req.body;
    const [result] = await pool.query(
      `INSERT INTO precios_catalogo (empresa_id, variedad_id, grado_id, longitud_id, precio, vigente_desde, vigente_hasta)
       VALUES (?,?,?,?,?,?,?)`,
      [req.user.empresaId, variedad_id, grado_id, longitud_id, precio, vigente_desde, vigente_hasta || null]
    );
    res.status(201).json({ id: result.insertId, message: 'Precio creado' });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
//  USUARIOS  /api/usuarios
// ══════════════════════════════════════════════════════════
r.get('/usuarios', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.email, u.rol, u.telefono, u.activo, u.ultimo_login
       FROM usuarios u WHERE u.empresa_id = ? ORDER BY u.nombre`,
      [req.user.empresaId]
    );
    // Agregar fincas asignadas a cada usuario
    for (const user of rows) {
      const [fincas] = await pool.query(
        `SELECT f.id, f.nombre, f.codigo FROM fincas f
         JOIN usuario_fincas uf ON uf.finca_id = f.id WHERE uf.usuario_id = ?`,
        [user.id]
      );
      user.fincas = fincas;
    }
    res.json(rows);
  } catch (e) { next(e); }
});

r.post('/usuarios', authMiddleware, roles('superadmin','admin_finca'),
  body('email').isEmail(),
  body('password').isLength({ min: 8 }),
  body('nombre').notEmpty(),
  body('apellido').notEmpty(),
  body('rol').isIn(['admin_finca','supervisor','vendedor','operario']),
  validate,
  async (req, res, next) => {
    try {
      const bcrypt = require('bcryptjs');
      const { nombre, apellido, email, password, rol, telefono, finca_ids } = req.body;
      const hash = await bcrypt.hash(password, 12);
      const [result] = await pool.query(
        `INSERT INTO usuarios (empresa_id, nombre, apellido, email, password_hash, rol, telefono)
         VALUES (?,?,?,?,?,?,?)`,
        [req.user.empresaId, nombre, apellido, email, hash, rol, telefono || null]
      );
      // Asignar fincas
      if (finca_ids && finca_ids.length) {
        for (const fId of finca_ids) {
          await pool.query(`INSERT IGNORE INTO usuario_fincas (usuario_id, finca_id) VALUES (?,?)`,
            [result.insertId, fId]);
        }
      }
      res.status(201).json({ id: result.insertId, message: 'Usuario creado' });
    } catch (e) { next(e); }
  }
);

r.put('/usuarios/:id/fincas', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const { finca_ids } = req.body;
    await pool.query(`DELETE FROM usuario_fincas WHERE usuario_id = ?`, [req.params.id]);
    for (const fId of (finca_ids || [])) {
      await pool.query(`INSERT INTO usuario_fincas (usuario_id, finca_id) VALUES (?,?)`, [req.params.id, fId]);
    }
    res.json({ message: 'Fincas del usuario actualizadas' });
  } catch (e) { next(e); }
});

r.put('/usuarios/:id', authMiddleware, roles('superadmin','admin_finca'), async (req, res, next) => {
  try {
    const { nombre, apellido, telefono, rol, activo } = req.body;
    await pool.query(
      `UPDATE usuarios SET nombre=?, apellido=?, telefono=?, rol=?, activo=?, updated_at=NOW()
       WHERE id=? AND empresa_id=?`,
      [nombre, apellido, telefono || null, rol, activo ?? 1, req.params.id, req.user.empresaId]
    );
    res.json({ message: 'Usuario actualizado' });
  } catch (e) { next(e); }
});

// ══════════════════════════════════════════════════════════
//  FINCAS  /api/fincas
// ══════════════════════════════════════════════════════════
r.get ('/fincas',                     authMiddleware, fincasCtrl.listarFincas);
r.get ('/fincas/:id',                 authMiddleware, fincasCtrl.obtenerFinca);
r.post('/fincas',                     authMiddleware, roles('superadmin','admin_finca'), fincasCtrl.crearFinca);
r.put ('/fincas/:id',                 authMiddleware, roles('superadmin','admin_finca'), fincasCtrl.actualizarFinca);

// Bloques
r.get ('/fincas/:fincaId/bloques',    authMiddleware, fincaAccess, fincasCtrl.listarBloques);
r.post('/fincas/:fincaId/bloques',    authMiddleware, fincaAccess, roles('superadmin','admin_finca','supervisor'), fincasCtrl.crearBloque);
r.put ('/bloques/:id',                authMiddleware, roles('superadmin','admin_finca'), fincasCtrl.actualizarBloque);

// Camas
r.get ('/bloques/:bloqueId/camas',    authMiddleware, fincasCtrl.listarCamas);
r.get ('/camas/:id',                  authMiddleware, fincasCtrl.obtenerCama);
r.post('/bloques/:bloqueId/camas',    authMiddleware, roles('superadmin','admin_finca','supervisor'), fincasCtrl.crearCama);
r.put ('/camas/:id',                  authMiddleware, roles('superadmin','admin_finca','supervisor'), fincasCtrl.actualizarCama);

// ══════════════════════════════════════════════════════════
//  PRODUCCIÓN  /api/produccion
// ══════════════════════════════════════════════════════════
r.get ('/produccion/pinches',              authMiddleware, prodCtrl.listarPinches);
r.post('/produccion/pinches',              authMiddleware, roles('superadmin','admin_finca','supervisor'), prodCtrl.crearPinch);
r.get ('/produccion/proyeccion-cosecha',   authMiddleware, prodCtrl.proyeccionCosecha);

r.get ('/produccion/cosechas',             authMiddleware, prodCtrl.listarCosechas);
r.post('/produccion/cosechas',             authMiddleware, prodCtrl.registrarCosecha);
r.get ('/produccion/cosechas/resumen-dia', authMiddleware, prodCtrl.resumenCosechaDiaria);

// ══════════════════════════════════════════════════════════
//  BUNCHES  /api/bunches
// ══════════════════════════════════════════════════════════
r.get ('/bunches',                    authMiddleware, bunchesCtrl.listarBunches);
r.get ('/bunches/stock-resumen',      authMiddleware, bunchesCtrl.stockResumen);
r.get ('/bunches/scan/:codigo_barras',authMiddleware, bunchesCtrl.escanearBunch);
r.post('/bunches',                    authMiddleware, roles('superadmin','admin_finca','supervisor'), bunchesCtrl.armarBunch);
r.post('/bunches/masivo',             authMiddleware, roles('superadmin','admin_finca','supervisor'), bunchesCtrl.armarBunchMasivo);
r.put ('/bunches/:id/baja',           authMiddleware, roles('superadmin','admin_finca','supervisor'), bunchesCtrl.darBajaBunch);
r.get ('/bunches/:id/historial',      authMiddleware, bunchesCtrl.historialBunch);

// Inventarios físicos
r.get ('/inventarios',                authMiddleware, async (req, res, next) => {
  try {
    const { finca_id } = req.query;
    const [rows] = await pool.query(
      `SELECT i.*, u.nombre AS usuario_nombre
       FROM inventarios i
       JOIN usuarios u ON u.id = i.usuario_id
       WHERE i.finca_id = ?
       ORDER BY i.fecha_inicio DESC`,
      [finca_id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

r.get ('/inventarios/:id',            authMiddleware, async (req, res, next) => {
  try {
    const [[inv]] = await pool.query(`SELECT * FROM inventarios WHERE id = ?`, [req.params.id]);
    if (!inv) return res.status(404).json({ message: 'Inventario no encontrado' });
    res.json(inv);
  } catch (e) { next(e); }
});

r.get ('/inventarios/:id/detalle',    authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id.bunch_id, b.codigo_barras, v.nombre AS variedad,
              g.nombre AS grado, l.etiqueta AS longitud, id.scanned_at
       FROM inventario_detalle id
       JOIN bunches b ON b.id = id.bunch_id
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE id.inventario_id = ?
       ORDER BY id.scanned_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

r.post('/inventarios',                authMiddleware, roles('superadmin','admin_finca','supervisor'), bunchesCtrl.iniciarInventario);
r.post('/inventarios/escanear',       authMiddleware, bunchesCtrl.escanearEnInventario);
r.put ('/inventarios/:id/cerrar',     authMiddleware, roles('superadmin','admin_finca','supervisor'), bunchesCtrl.cerrarInventario);

// ══════════════════════════════════════════════════════════
//  VENTAS  /api/ventas
// ══════════════════════════════════════════════════════════
r.get ('/ventas/clientes',            authMiddleware, ordenesCtrl.listarClientes);
r.post('/ventas/clientes',            authMiddleware, roles('superadmin','admin_finca','vendedor'), ordenesCtrl.crearCliente);
r.put ('/ventas/clientes/:id',        authMiddleware, roles('superadmin','admin_finca','vendedor'), ordenesCtrl.actualizarCliente);

r.get ('/ventas/ordenes',             authMiddleware, ordenesCtrl.listarOrdenes);
r.get ('/ventas/ordenes/:id',         authMiddleware, ordenesCtrl.obtenerOrden);
r.post('/ventas/ordenes',             authMiddleware, roles('superadmin','admin_finca','vendedor'), ordenesCtrl.crearOrden);
r.put ('/ventas/ordenes/:id/estado',  authMiddleware, roles('superadmin','admin_finca','vendedor'), ordenesCtrl.cambiarEstadoOrden);

r.post('/ventas/picking',             authMiddleware, ordenesCtrl.pickingEscanear);
// Cajas
r.get('/ventas/cajas', authMiddleware, async (req, res, next) => {
  try {
    const { finca_id } = req.query;
    const [rows] = await pool.query(
      `SELECT c.*, o.numero AS orden_numero, cl.nombre AS cliente
       FROM cajas c
       JOIN ordenes o ON o.id = c.orden_id
       JOIN clientes cl ON cl.id = o.cliente_id
       WHERE o.finca_id = ?
       ORDER BY c.created_at DESC`,
      [finca_id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

r.put('/ventas/cajas/:id/empacar', authMiddleware, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { bunch_ids } = req.body;
    const { id } = req.params;

    await conn.query(
      `UPDATE cajas SET num_bunches = ?, fecha_empaque = NOW() WHERE id = ?`,
      [bunch_ids.length, id]
    );

    for (const bId of bunch_ids) {
      await conn.query(`INSERT IGNORE INTO caja_bunches (caja_id, bunch_id) VALUES (?,?)`, [id, bId]);
      await conn.query(`UPDATE bunches SET estado = 'vendido' WHERE id = ?`, [bId]);
      await conn.query(
        `INSERT INTO bunch_movimientos (bunch_id, estado_anterior, estado_nuevo, motivo, referencia_id, referencia_tipo, usuario_id)
         VALUES (?, 'reservado', 'vendido', ?, ?, 'caja', ?)`,
        [bId, `Empacado en caja ${id}`, id, req.user.id]
      );
    }

    await conn.commit();
    res.json({ message: 'Caja empacada correctamente' });
  } catch (e) { await conn.rollback(); next(e); }
  finally { conn.release(); }
});

r.put('/ventas/cajas/:id/estado', authMiddleware, async (req, res, next) => {
  try {
    const { estado } = req.body;
    await pool.query(`UPDATE cajas SET estado = ? WHERE id = ?`, [estado, req.params.id]);
    res.json({ message: 'Estado actualizado' });
  } catch (e) { next(e); }
});

r.put('/ventas/cajas/:id/despachar', authMiddleware, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { guia_aerea, fecha_despacho } = req.body;
    const { id } = req.params;

    await conn.query(
      `UPDATE cajas SET estado = 'despachada', guia_aerea = ?, fecha_despacho = ? WHERE id = ?`,
      [guia_aerea || null, fecha_despacho, id]
    );

    // Marcar bunches como despachados
    const [bunches] = await conn.query(`SELECT bunch_id FROM caja_bunches WHERE caja_id = ?`, [id]);
    for (const { bunch_id } of bunches) {
      await conn.query(`UPDATE bunches SET estado = 'despachado' WHERE id = ?`, [bunch_id]);
      await conn.query(
        `INSERT INTO bunch_movimientos (bunch_id, estado_anterior, estado_nuevo, motivo, referencia_id, referencia_tipo, usuario_id)
         VALUES (?, 'vendido', 'despachado', ?, ?, 'caja', ?)`,
        [bunch_id, `Despachado guía ${guia_aerea || 'N/A'}`, id, req.user.id]
      );
    }

    await conn.commit();
    res.json({ message: 'Caja despachada' });
  } catch (e) { await conn.rollback(); next(e); }
  finally { conn.release(); }
});

// ══════════════════════════════════════════════════════════
//  REPORTES  /api/reportes
// ══════════════════════════════════════════════════════════
r.get('/reportes/dashboard/:fincaId', authMiddleware, fincaAccess, reportesCtrl.dashboardFinca);
r.get('/reportes/produccion',         authMiddleware, reportesCtrl.reporteProduccion);
r.get('/reportes/ventas',             authMiddleware, reportesCtrl.reporteVentas);
r.get('/reportes/kpis-camas',         authMiddleware, reportesCtrl.kpisCamas);

// ── Notificaciones ────────────────────────────────────────────────────────────
r.get('/notificaciones', authMiddleware, notifCtrl.getNotificaciones);

// ── Suscripciones (solo superadmin) ──────────────────────────────────────────
r.get ('/suscripcion/mi',                         authMiddleware, async (req, res, next) => {
  try {
    const [[e]] = await pool.query(
      `SELECT suscripcion_estado, suscripcion_vence,
              DATEDIFF(suscripcion_vence, CURDATE()) AS dias_restantes
       FROM empresas WHERE id = ?`,
      [req.user.empresaId]
    );
    res.json(e || {});
  } catch (err) { next(err); }
});
r.get ('/suscripcion/empresas',                   authMiddleware, roles('superadmin'), suscCtrl.listarEmpresas);
r.post('/suscripcion/empresas',                 authMiddleware, roles('superadmin'), suscCtrl.crearEmpresa);
r.get ('/suscripcion/empresas/:empresaId',      authMiddleware, roles('superadmin'), suscCtrl.detalleEmpresa);
r.put ('/suscripcion/empresas/:empresaId/estado', authMiddleware, roles('superadmin'), suscCtrl.cambiarEstado);
r.post('/suscripcion/pagos',                    authMiddleware, roles('superadmin'), suscCtrl.registrarPago);

module.exports = r;
