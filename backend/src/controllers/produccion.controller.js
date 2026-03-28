const { pool } = require('../config/database');

// ═══════════════════════════════════════════════════════════
//  PINCHES
// ═══════════════════════════════════════════════════════════

async function listarPinches(req, res, next) {
  try {
    const { finca_id, fecha_desde, fecha_hasta, bloque_id } = req.query;
    let q = `
      SELECT p.*, c.codigo AS cama, b.nombre AS bloque, b.id AS bloque_id,
             v.nombre AS variedad, v.color_principal,
             u.nombre AS usuario_nombre,
             DATEDIFF(p.fecha_esperada_corte, CURDATE()) AS dias_restantes
      FROM pinches p
      JOIN camas c ON c.id = p.cama_id
      JOIN bloques b ON b.id = c.bloque_id
      JOIN fincas f ON f.id = b.finca_id
      JOIN variedades v ON v.id = p.variedad_id
      JOIN usuarios u ON u.id = p.usuario_id
      WHERE 1=1`;
    const params = [];

    if (finca_id)    { q += ` AND f.id = ?`;                 params.push(finca_id); }
    if (bloque_id)   { q += ` AND b.id = ?`;                 params.push(bloque_id); }
    if (fecha_desde) { q += ` AND p.fecha_pinch >= ?`;        params.push(fecha_desde); }
    if (fecha_hasta) { q += ` AND p.fecha_pinch <= ?`;        params.push(fecha_hasta); }

    q += ` ORDER BY p.fecha_esperada_corte ASC`;
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function crearPinch(req, res, next) {
  try {
    const { cama_id, variedad_id, fecha_pinch, num_tallos_esperados, observaciones } = req.body;

    // Calcular fecha esperada de corte
    const [varRows] = await pool.query(
      `SELECT dias_al_corte FROM variedades WHERE id = ?`, [variedad_id]
    );
    if (!varRows.length) return res.status(404).json({ message: 'Variedad no encontrada' });

    const fechaBase  = new Date(fecha_pinch);
    fechaBase.setDate(fechaBase.getDate() + varRows[0].dias_al_corte);
    const fechaEsperada = fechaBase.toISOString().split('T')[0];

    const [r] = await pool.query(
      `INSERT INTO pinches (cama_id, variedad_id, fecha_pinch, fecha_esperada_corte,
                             num_tallos_esperados, usuario_id, observaciones)
       VALUES (?,?,?,?,?,?,?)`,
      [cama_id, variedad_id, fecha_pinch, fechaEsperada,
       num_tallos_esperados || null, req.user.id, observaciones || null]
    );

    // Actualizar variedad en la cama
    await pool.query(`UPDATE camas SET variedad_id = ? WHERE id = ?`, [variedad_id, cama_id]);

    res.status(201).json({
      id: r.insertId,
      fecha_esperada_corte: fechaEsperada,
      message: 'Pinch registrado',
    });
  } catch (err) { next(err); }
}

// Proyección de cosecha próxima (próximos N días)
async function proyeccionCosecha(req, res, next) {
  try {
    const { finca_id, dias = 14 } = req.query;
    const [rows] = await pool.query(
      `SELECT p.id, p.fecha_esperada_corte, p.num_tallos_esperados,
              c.codigo AS cama, b.nombre AS bloque,
              v.nombre AS variedad, v.color_principal,
              DATEDIFF(p.fecha_esperada_corte, CURDATE()) AS dias_restantes
       FROM pinches p
       JOIN camas c ON c.id = p.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN fincas f ON f.id = b.finca_id
       JOIN variedades v ON v.id = p.variedad_id
       WHERE f.id = ?
         AND p.fecha_esperada_corte BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
       ORDER BY p.fecha_esperada_corte ASC`,
      [finca_id, parseInt(dias)]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

// ═══════════════════════════════════════════════════════════
//  COSECHAS
// ═══════════════════════════════════════════════════════════

async function listarCosechas(req, res, next) {
  try {
    const { finca_id, fecha_desde, fecha_hasta, bloque_id } = req.query;
    let q = `
      SELECT co.*, c.codigo AS cama, b.nombre AS bloque,
             v.nombre AS variedad, v.color_principal,
             u.nombre AS usuario_nombre
      FROM cosechas co
      JOIN camas c ON c.id = co.cama_id
      JOIN bloques b ON b.id = c.bloque_id
      JOIN fincas f ON f.id = b.finca_id
      JOIN variedades v ON v.id = co.variedad_id
      JOIN usuarios u ON u.id = co.usuario_id
      WHERE 1=1`;
    const params = [];

    if (finca_id)    { q += ` AND f.id = ?`;            params.push(finca_id); }
    if (bloque_id)   { q += ` AND b.id = ?`;            params.push(bloque_id); }
    if (fecha_desde) { q += ` AND co.fecha_cosecha >= ?`; params.push(fecha_desde); }
    if (fecha_hasta) { q += ` AND co.fecha_cosecha <= ?`; params.push(fecha_hasta); }

    q += ` ORDER BY co.fecha_cosecha DESC, co.created_at DESC`;
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function registrarCosecha(req, res, next) {
  try {
    const { cama_id, variedad_id, fecha_cosecha, tallos_cosechados,
            tallos_descartados, motivo_descarte, observaciones } = req.body;

    // Buscar pinch activo más cercano para esta cama/variedad
    const [pinchRows] = await pool.query(
      `SELECT id FROM pinches
       WHERE cama_id = ? AND variedad_id = ?
         AND fecha_esperada_corte <= DATE_ADD(?, INTERVAL 5 DAY)
         AND fecha_esperada_corte >= DATE_SUB(?, INTERVAL 5 DAY)
       ORDER BY ABS(DATEDIFF(fecha_esperada_corte, ?)) ASC LIMIT 1`,
      [cama_id, variedad_id, fecha_cosecha, fecha_cosecha, fecha_cosecha]
    );

    const pinch_id = pinchRows.length ? pinchRows[0].id : null;

    const [r] = await pool.query(
      `INSERT INTO cosechas (cama_id, pinch_id, variedad_id, fecha_cosecha,
                              tallos_cosechados, tallos_descartados,
                              motivo_descarte, usuario_id, observaciones)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [cama_id, pinch_id, variedad_id, fecha_cosecha,
       tallos_cosechados, tallos_descartados || 0,
       motivo_descarte || null, req.user.id, observaciones || null]
    );

    res.status(201).json({ id: r.insertId, pinch_id, message: 'Cosecha registrada' });
  } catch (err) { next(err); }
}

async function resumenCosechaDiaria(req, res, next) {
  try {
    const { finca_id, fecha } = req.query;
    const [rows] = await pool.query(
      `SELECT v.nombre AS variedad, v.color_principal,
              SUM(co.tallos_cosechados) AS total_tallos,
              SUM(co.tallos_descartados) AS total_descartados,
              COUNT(DISTINCT co.cama_id) AS camas_cosechadas
       FROM cosechas co
       JOIN camas c ON c.id = co.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = co.variedad_id
       WHERE b.finca_id = ? AND co.fecha_cosecha = ?
       GROUP BY v.id, v.nombre, v.color_principal
       ORDER BY total_tallos DESC`,
      [finca_id, fecha || new Date().toISOString().split('T')[0]]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

module.exports = {
  listarPinches, crearPinch, proyeccionCosecha,
  listarCosechas, registrarCosecha, resumenCosechaDiaria,
};
