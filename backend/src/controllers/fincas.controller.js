const { pool } = require('../config/database');

// ═══════════════════════════════════════════════════════════
//  FINCAS
// ═══════════════════════════════════════════════════════════

async function listarFincas(req, res, next) {
  try {
    const { user } = req;
    let query = `
      SELECT f.*, e.nombre AS empresa
      FROM fincas f
      JOIN empresas e ON e.id = f.empresa_id
      WHERE f.activo = 1`;
    const params = [];

    if (user.rol !== 'superadmin') {
      query += ` AND f.empresa_id = ?`;
      params.push(user.empresaId);
      if (user.fincas && user.fincas.length) {
        query += ` AND f.id IN (${user.fincas.map(() => '?').join(',')})`;
        params.push(...user.fincas);
      }
    }

    query += ` ORDER BY e.nombre, f.nombre`;
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function obtenerFinca(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT f.*, e.nombre AS empresa
       FROM fincas f JOIN empresas e ON e.id = f.empresa_id
       WHERE f.id = ?`, [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Finca no encontrada' });
    res.json(rows[0]);
  } catch (err) { next(err); }
}

async function crearFinca(req, res, next) {
  try {
    const { empresa_id, nombre, codigo, pais, ciudad, direccion, zona_horaria, hectareas } = req.body;
    const [r] = await pool.query(
      `INSERT INTO fincas (empresa_id, nombre, codigo, pais, ciudad, direccion, zona_horaria, hectareas)
       VALUES (?,?,?,?,?,?,?,?)`,
      [empresa_id, nombre, codigo, pais, ciudad || null, direccion || null,
       zona_horaria || 'America/Guayaquil', hectareas || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Finca creada' });
  } catch (err) { next(err); }
}

async function actualizarFinca(req, res, next) {
  try {
    const { nombre, ciudad, direccion, zona_horaria, hectareas, activo } = req.body;
    await pool.query(
      `UPDATE fincas SET nombre=?, ciudad=?, direccion=?, zona_horaria=?, hectareas=?, activo=?
       WHERE id=?`,
      [nombre, ciudad, direccion, zona_horaria, hectareas, activo ?? 1, req.params.id]
    );
    res.json({ message: 'Finca actualizada' });
  } catch (err) { next(err); }
}

// ═══════════════════════════════════════════════════════════
//  BLOQUES
// ═══════════════════════════════════════════════════════════

async function listarBloques(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT b.*, f.nombre AS finca, f.codigo AS finca_codigo
       FROM bloques b JOIN fincas f ON f.id = b.finca_id
       WHERE b.finca_id = ? AND b.activo = 1
       ORDER BY b.nombre`,
      [req.params.fincaId]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

async function crearBloque(req, res, next) {
  try {
    const { nombre, codigo, area_m2, descripcion } = req.body;
    const [r] = await pool.query(
      `INSERT INTO bloques (finca_id, nombre, codigo, area_m2, descripcion)
       VALUES (?,?,?,?,?)`,
      [req.params.fincaId, nombre, codigo, area_m2 || null, descripcion || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Bloque creado' });
  } catch (err) { next(err); }
}

async function actualizarBloque(req, res, next) {
  try {
    const { nombre, codigo, area_m2, descripcion, activo } = req.body;
    await pool.query(
      `UPDATE bloques SET nombre=?, codigo=?, area_m2=?, descripcion=?, activo=? WHERE id=?`,
      [nombre, codigo, area_m2, descripcion, activo ?? 1, req.params.id]
    );
    res.json({ message: 'Bloque actualizado' });
  } catch (err) { next(err); }
}

// ═══════════════════════════════════════════════════════════
//  CAMAS
// ═══════════════════════════════════════════════════════════

async function listarCamas(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, v.nombre AS variedad, v.color_principal, v.dias_al_corte,
              b.nombre AS bloque
       FROM camas c
       JOIN bloques b ON b.id = c.bloque_id
       LEFT JOIN variedades v ON v.id = c.variedad_id
       WHERE c.bloque_id = ? AND c.activo = 1
       ORDER BY c.codigo`,
      [req.params.bloqueId]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

async function obtenerCama(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, v.nombre AS variedad, v.color_principal, v.dias_al_corte,
              b.nombre AS bloque, f.nombre AS finca
       FROM camas c
       JOIN bloques b ON b.id = c.bloque_id
       JOIN fincas f ON f.id = b.finca_id
       LEFT JOIN variedades v ON v.id = c.variedad_id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Cama no encontrada' });
    res.json(rows[0]);
  } catch (err) { next(err); }
}

async function crearCama(req, res, next) {
  try {
    const { codigo, variedad_id, num_plantas, largo_metros, ancho_metros, fecha_siembra, observaciones } = req.body;
    const [r] = await pool.query(
      `INSERT INTO camas (bloque_id, codigo, variedad_id, num_plantas,
                          largo_metros, ancho_metros, fecha_siembra, observaciones)
       VALUES (?,?,?,?,?,?,?,?)`,
      [req.params.bloqueId, codigo, variedad_id || null, num_plantas || null,
       largo_metros || null, ancho_metros || null, fecha_siembra || null, observaciones || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Cama creada' });
  } catch (err) { next(err); }
}

async function actualizarCama(req, res, next) {
  try {
    const { codigo, variedad_id, num_plantas, largo_metros, ancho_metros,
            fecha_siembra, observaciones, activo } = req.body;
    await pool.query(
      `UPDATE camas SET codigo=?, variedad_id=?, num_plantas=?, largo_metros=?,
              ancho_metros=?, fecha_siembra=?, observaciones=?, activo=? WHERE id=?`,
      [codigo, variedad_id, num_plantas, largo_metros, ancho_metros,
       fecha_siembra, observaciones, activo ?? 1, req.params.id]
    );
    res.json({ message: 'Cama actualizada' });
  } catch (err) { next(err); }
}

module.exports = {
  listarFincas, obtenerFinca, crearFinca, actualizarFinca,
  listarBloques, crearBloque, actualizarBloque,
  listarCamas, obtenerCama, crearCama, actualizarCama,
};
