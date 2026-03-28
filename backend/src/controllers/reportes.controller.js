const { pool } = require('../config/database');

// Dashboard principal — resumen ejecutivo de una finca
async function dashboardFinca(req, res, next) {
  try {
    const { finca_id } = req.params;
    const hoy = new Date().toISOString().split('T')[0];

    const [[stockFrio]] = await pool.query(
      `SELECT COUNT(*) AS bunches, COALESCE(SUM(num_tallos),0) AS tallos
       FROM bunches WHERE finca_id = ? AND estado = 'en_frio'`, [finca_id]
    );

    const [[cosechaHoy]] = await pool.query(
      `SELECT COALESCE(SUM(co.tallos_cosechados),0) AS tallos_hoy,
              COUNT(DISTINCT co.cama_id) AS camas_cosechadas
       FROM cosechas co
       JOIN camas c ON c.id = co.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       WHERE b.finca_id = ? AND co.fecha_cosecha = ?`, [finca_id, hoy]
    );

    const [[ordenesActivas]] = await pool.query(
      `SELECT COUNT(*) AS total FROM ordenes
       WHERE finca_id = ? AND estado IN ('confirmada','en_picking','lista')`, [finca_id]
    );

    const [pinchesProximos] = await pool.query(
      `SELECT COUNT(*) AS total FROM pinches p
       JOIN camas c ON c.id = p.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       WHERE b.finca_id = ?
         AND p.fecha_esperada_corte BETWEEN ? AND DATE_ADD(?, INTERVAL 7 DAY)`,
      [finca_id, hoy, hoy]
    );

    const [topVariedades] = await pool.query(
      `SELECT v.nombre AS variedad, v.color_principal,
              SUM(co.tallos_cosechados) AS tallos
       FROM cosechas co
       JOIN camas c ON c.id = co.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = co.variedad_id
       WHERE b.finca_id = ? AND co.fecha_cosecha >= DATE_SUB(?, INTERVAL 30 DAY)
       GROUP BY v.id, v.nombre, v.color_principal
       ORDER BY tallos DESC LIMIT 5`, [finca_id, hoy]
    );

    res.json({
      stock_frio:       stockFrio,
      cosecha_hoy:      cosechaHoy,
      ordenes_activas:  ordenesActivas[0]?.total || 0,
      pinches_proximos: pinchesProximos[0]?.total || 0,
      top_variedades:   topVariedades,
    });
  } catch (err) { next(err); }
}

// Reporte de producción semanal
async function reporteProduccion(req, res, next) {
  try {
    const { finca_id, fecha_desde, fecha_hasta } = req.query;
    const [rows] = await pool.query(
      `SELECT v.nombre AS variedad, v.color_principal,
              DATE(co.fecha_cosecha) AS fecha,
              SUM(co.tallos_cosechados) AS tallos_cosechados,
              SUM(co.tallos_descartados) AS tallos_descartados,
              ROUND(SUM(co.tallos_descartados) / NULLIF(SUM(co.tallos_cosechados + co.tallos_descartados),0) * 100, 2) AS pct_merma
       FROM cosechas co
       JOIN camas c ON c.id = co.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = co.variedad_id
       WHERE b.finca_id = ? AND co.fecha_cosecha BETWEEN ? AND ?
       GROUP BY v.id, v.nombre, v.color_principal, DATE(co.fecha_cosecha)
       ORDER BY fecha DESC, tallos_cosechados DESC`,
      [finca_id, fecha_desde, fecha_hasta]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

// Reporte de ventas por canal
async function reporteVentas(req, res, next) {
  try {
    const { empresa_id, fecha_desde, fecha_hasta } = req.query;
    const [porCanal] = await pool.query(
      `SELECT o.canal, COUNT(o.id) AS ordenes,
              SUM(o.total) AS total_usd
       FROM ordenes o
       WHERE o.empresa_id = ? AND o.fecha_orden BETWEEN ? AND ?
         AND o.estado NOT IN ('borrador','cancelada')
       GROUP BY o.canal ORDER BY total_usd DESC`,
      [empresa_id || req.user.empresaId, fecha_desde, fecha_hasta]
    );

    const [topClientes] = await pool.query(
      `SELECT c.nombre AS cliente, c.tipo, c.pais,
              COUNT(o.id) AS ordenes, SUM(o.total) AS total_usd
       FROM ordenes o
       JOIN clientes c ON c.id = o.cliente_id
       WHERE o.empresa_id = ? AND o.fecha_orden BETWEEN ? AND ?
         AND o.estado NOT IN ('borrador','cancelada')
       GROUP BY c.id, c.nombre, c.tipo, c.pais
       ORDER BY total_usd DESC LIMIT 10`,
      [empresa_id || req.user.empresaId, fecha_desde, fecha_hasta]
    );

    res.json({ por_canal: porCanal, top_clientes: topClientes });
  } catch (err) { next(err); }
}

// KPIs de productividad por cama
async function kpisCamas(req, res, next) {
  try {
    const { finca_id, fecha_desde, fecha_hasta } = req.query;
    const [rows] = await pool.query(
      `SELECT b.nombre AS bloque, c.codigo AS cama,
              v.nombre AS variedad,
              SUM(co.tallos_cosechados) AS tallos_totales,
              COUNT(DISTINCT co.fecha_cosecha) AS dias_cosechados,
              ROUND(SUM(co.tallos_cosechados) / NULLIF(c.num_plantas,0), 2) AS tallos_por_planta
       FROM cosechas co
       JOIN camas c ON c.id = co.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = co.variedad_id
       WHERE b.finca_id = ? AND co.fecha_cosecha BETWEEN ? AND ?
       GROUP BY b.id, b.nombre, c.id, c.codigo, v.nombre, c.num_plantas
       ORDER BY tallos_totales DESC`,
      [finca_id, fecha_desde, fecha_hasta]
    );
    res.json(rows);
  } catch (err) { next(err); }
}

module.exports = { dashboardFinca, reporteProduccion, reporteVentas, kpisCamas };
