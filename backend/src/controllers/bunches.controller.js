const { pool } = require('../config/database');
const { generarCodigoBarras, proximoSecuencialBunch } = require('../utils/generators');

// ═══════════════════════════════════════════════════════════
//  BUNCHES — INVENTARIO
// ═══════════════════════════════════════════════════════════

async function listarBunches(req, res, next) {
  try {
    const { finca_id, variedad_id, grado_id, longitud_id, estado, fecha_desde, fecha_hasta } = req.query;
    let q = `
      SELECT b.id, b.codigo_barras, b.fecha_corte, b.fecha_armado,
             b.num_tallos, b.estado, b.precio_unitario, b.moneda,
             f.nombre AS finca, f.codigo AS finca_codigo,
             v.nombre AS variedad, v.color_principal,
             g.nombre AS grado, l.cms, l.etiqueta AS longitud,
             u.nombre AS armado_por
      FROM bunches b
      JOIN fincas f ON f.id = b.finca_id
      JOIN variedades v ON v.id = b.variedad_id
      JOIN grados g ON g.id = b.grado_id
      JOIN longitudes l ON l.id = b.longitud_id
      JOIN usuarios u ON u.id = b.usuario_armado_id
      WHERE 1=1`;
    const params = [];

    if (finca_id)    { q += ` AND b.finca_id = ?`;     params.push(finca_id); }
    if (variedad_id) { q += ` AND b.variedad_id = ?`;  params.push(variedad_id); }
    if (grado_id)    { q += ` AND b.grado_id = ?`;     params.push(grado_id); }
    if (longitud_id) { q += ` AND b.longitud_id = ?`;  params.push(longitud_id); }
    if (estado)      { q += ` AND b.estado = ?`;        params.push(estado); }
    if (fecha_desde) { q += ` AND b.fecha_corte >= ?`; params.push(fecha_desde); }
    if (fecha_hasta) { q += ` AND b.fecha_corte <= ?`; params.push(fecha_hasta); }

    q += ` ORDER BY b.fecha_armado DESC`;
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function stockResumen(req, res, next) {
  try {
    const { finca_id } = req.query;
    const [rows] = await pool.query(
      `SELECT v.nombre AS variedad, v.color_principal,
              g.nombre AS grado, l.etiqueta AS longitud,
              COUNT(b.id) AS total_bunches,
              SUM(b.num_tallos) AS total_tallos,
              b.estado
       FROM bunches b
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE b.finca_id = ? AND b.estado = 'en_frio'
       GROUP BY v.id, v.nombre, v.color_principal, g.id, g.nombre, l.id, l.etiqueta, b.estado
       ORDER BY v.nombre, g.orden, l.cms`,
      [finca_id]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

// ── ESCANEAR — buscar bunch por código de barras ───────────
async function escanearBunch(req, res, next) {
  try {
    const { codigo_barras } = req.params;
    const [rows] = await pool.query(
      `SELECT b.*, f.nombre AS finca, f.codigo AS finca_codigo,
              v.nombre AS variedad, v.color_principal,
              g.nombre AS grado, l.cms, l.etiqueta AS longitud
       FROM bunches b
       JOIN fincas f ON f.id = b.finca_id
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE b.codigo_barras = ?`,
      [codigo_barras]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Código de barras no encontrado', codigo_barras });
    }
    res.json(rows[0]);
  } catch (err) { next(err); }
}

// ── ARMAR BUNCH ────────────────────────────────────────────
async function armarBunch(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { finca_id, variedad_id, grado_id, longitud_id, fecha_corte,
            num_tallos, cosecha_id, precio_unitario, observaciones } = req.body;

    // Obtener datos para generar código
    const [[finca]]    = await conn.query(`SELECT codigo FROM fincas WHERE id = ?`, [finca_id]);
    const [[variedad]] = await conn.query(`SELECT nombre FROM variedades WHERE id = ?`, [variedad_id]);
    const [[grado]]    = await conn.query(`SELECT nombre FROM grados WHERE id = ?`, [grado_id]);
    const [[longitud]] = await conn.query(`SELECT cms FROM longitudes WHERE id = ?`, [longitud_id]);

    const secuencial = await proximoSecuencialBunch(conn, finca_id, fecha_corte);

    const codigoBarras = generarCodigoBarras({
      codigoFinca:    finca.codigo,
      codigoVariedad: variedad.nombre,
      fechaCorte:     fecha_corte,
      codigoGrado:    grado.nombre,
      cms:            longitud.cms,
      secuencial,
    });

    const [r] = await conn.query(
      `INSERT INTO bunches (codigo_barras, finca_id, variedad_id, grado_id, longitud_id,
                             fecha_corte, num_tallos, cosecha_id, usuario_armado_id,
                             precio_unitario, observaciones)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [codigoBarras, finca_id, variedad_id, grado_id, longitud_id,
       fecha_corte, num_tallos || 25, cosecha_id || null,
       req.user.id, precio_unitario || null, observaciones || null]
    );

    // Registrar movimiento inicial
    await conn.query(
      `INSERT INTO bunch_movimientos (bunch_id, estado_nuevo, motivo, referencia_tipo, usuario_id)
       VALUES (?, 'en_frio', 'Armado inicial', 'inventario', ?)`,
      [r.insertId, req.user.id]
    );

    await conn.commit();
    res.status(201).json({ id: r.insertId, codigo_barras: codigoBarras, message: 'Bunch armado' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// ── ARMADO MASIVO (mismo variedad/grado/longitud, N bunches) ─
async function armarBunchMasivo(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { finca_id, variedad_id, grado_id, longitud_id, fecha_corte,
            num_tallos, cantidad, cosecha_id, precio_unitario } = req.body;

    const [[finca]]    = await conn.query(`SELECT codigo FROM fincas WHERE id = ?`, [finca_id]);
    const [[variedad]] = await conn.query(`SELECT nombre FROM variedades WHERE id = ?`, [variedad_id]);
    const [[grado]]    = await conn.query(`SELECT nombre FROM grados WHERE id = ?`, [grado_id]);
    const [[longitud]] = await conn.query(`SELECT cms FROM longitudes WHERE id = ?`, [longitud_id]);

    const creados = [];
    for (let i = 0; i < parseInt(cantidad); i++) {
      const secuencial = await proximoSecuencialBunch(conn, finca_id, fecha_corte);
      const codigoBarras = generarCodigoBarras({
        codigoFinca: finca.codigo, codigoVariedad: variedad.nombre,
        fechaCorte: fecha_corte, codigoGrado: grado.nombre,
        cms: longitud.cms, secuencial,
      });

      const [r] = await conn.query(
        `INSERT INTO bunches (codigo_barras, finca_id, variedad_id, grado_id, longitud_id,
                               fecha_corte, num_tallos, cosecha_id, usuario_armado_id, precio_unitario)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [codigoBarras, finca_id, variedad_id, grado_id, longitud_id,
         fecha_corte, num_tallos || 25, cosecha_id || null, req.user.id, precio_unitario || null]
      );

      await conn.query(
        `INSERT INTO bunch_movimientos (bunch_id, estado_nuevo, motivo, referencia_tipo, usuario_id)
         VALUES (?, 'en_frio', 'Armado masivo', 'inventario', ?)`,
        [r.insertId, req.user.id]
      );

      creados.push({ id: r.insertId, codigo_barras: codigoBarras });
    }

    await conn.commit();
    res.status(201).json({ creados, total: creados.length, message: `${cantidad} bunches armados` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// ── BAJA / AJUSTE DE BUNCH ─────────────────────────────────
async function darBajaBunch(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { motivo } = req.body;
    const { id } = req.params;

    const [[bunch]] = await conn.query(`SELECT estado FROM bunches WHERE id = ?`, [id]);
    if (!bunch) return res.status(404).json({ message: 'Bunch no encontrado' });

    await conn.query(`UPDATE bunches SET estado = 'baja' WHERE id = ?`, [id]);
    await conn.query(
      `INSERT INTO bunch_movimientos (bunch_id, estado_anterior, estado_nuevo, motivo, referencia_tipo, usuario_id)
       VALUES (?, ?, 'baja', ?, 'ajuste', ?)`,
      [id, bunch.estado, motivo || 'Baja manual', req.user.id]
    );

    await conn.commit();
    res.json({ message: 'Bunch dado de baja' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// ── HISTORIAL DE MOVIMIENTOS ───────────────────────────────
async function historialBunch(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT bm.*, u.nombre AS usuario
       FROM bunch_movimientos bm
       JOIN usuarios u ON u.id = bm.usuario_id
       WHERE bm.bunch_id = ?
       ORDER BY bm.created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

// ═══════════════════════════════════════════════════════════
//  INVENTARIO FÍSICO
// ═══════════════════════════════════════════════════════════

async function iniciarInventario(req, res, next) {
  try {
    const { finca_id, nombre } = req.body;
    const [r] = await pool.query(
      `INSERT INTO inventarios (finca_id, nombre, fecha_inicio, usuario_id)
       VALUES (?, ?, NOW(), ?)`,
      [finca_id, nombre, req.user.id]
    );
    res.status(201).json({ id: r.insertId, message: 'Inventario iniciado' });
  } catch (err) { next(err); }
}

async function escanearEnInventario(req, res, next) {
  try {
    const { inventario_id, codigo_barras } = req.body;

    const [[bunch]] = await pool.query(
      `SELECT b.id, b.estado, v.nombre AS variedad, g.nombre AS grado, l.etiqueta AS longitud
       FROM bunches b
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE b.codigo_barras = ?`,
      [codigo_barras]
    );
    if (!bunch) return res.status(404).json({ message: 'Código no encontrado', codigo_barras });
    if (bunch.estado === 'baja') return res.status(400).json({ message: 'Bunch dado de baja', bunch });

    // Evitar duplicado en mismo inventario
    const [[dup]] = await pool.query(
      `SELECT id FROM inventario_detalle WHERE inventario_id = ? AND bunch_id = ?`,
      [inventario_id, bunch.id]
    );
    if (dup) return res.status(409).json({ message: 'Bunch ya escaneado en este inventario', bunch });

    await pool.query(
      `INSERT INTO inventario_detalle (inventario_id, bunch_id, usuario_id)
       VALUES (?, ?, ?)`,
      [inventario_id, bunch.id, req.user.id]
    );

    res.status(201).json({ message: 'Escaneado correctamente', bunch });
  } catch (err) { next(err); }
}

async function cerrarInventario(req, res, next) {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE inventarios SET estado = 'finalizado', fecha_fin = NOW() WHERE id = ?`, [id]
    );
    // Resumen
    const [resumen] = await pool.query(
      `SELECT v.nombre AS variedad, g.nombre AS grado, l.etiqueta AS longitud,
              COUNT(id.id) AS total_bunches
       FROM inventario_detalle id
       JOIN bunches b ON b.id = id.bunch_id
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE id.inventario_id = ?
       GROUP BY v.nombre, g.nombre, l.etiqueta
       ORDER BY v.nombre`,
      [id]
    );
    res.json({ message: 'Inventario cerrado', resumen });
  } catch (err) { next(err); }
}

module.exports = {
  listarBunches, stockResumen, escanearBunch,
  armarBunch, armarBunchMasivo, darBajaBunch, historialBunch,
  iniciarInventario, escanearEnInventario, cerrarInventario,
};
