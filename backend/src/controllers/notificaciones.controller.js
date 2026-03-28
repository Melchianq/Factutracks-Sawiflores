const { pool } = require('../config/database');

/**
 * Genera notificaciones dinámicas basadas en el estado actual de la DB.
 * No hay tabla de notificaciones — se calculan en tiempo real.
 *
 * Tipos de alerta:
 *  - cosecha_urgente   → pinch con fecha_esperada_corte en ≤ 2 días
 *  - cosecha_proxima   → pinch con fecha_esperada_corte en 3-7 días
 *  - stock_bajo        → variedad con < 10 bunches en frío
 *  - sin_stock         → variedad con 0 bunches en frío pero hay órdenes pendientes
 *  - orden_sin_picking → orden confirmada con > 24h sin avance de picking
 *  - bunch_baja        → más de 20 bunches dados de baja en los últimos 7 días
 */
async function getNotificaciones(req, res, next) {
  try {
    const { finca_id } = req.query;
    if (!finca_id) return res.json([]);

    const alertas = [];
    const hoy = new Date().toISOString().split('T')[0];

    // ── 1. Cosechas urgentes (≤ 2 días) ─────────────────
    const [urgentes] = await pool.query(
      `SELECT p.id, p.fecha_esperada_corte,
              DATEDIFF(p.fecha_esperada_corte, CURDATE()) AS dias,
              v.nombre AS variedad, v.color_principal,
              c.codigo AS cama, b.nombre AS bloque
       FROM pinches p
       JOIN camas c ON c.id = p.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = p.variedad_id
       WHERE b.finca_id = ?
         AND p.fecha_esperada_corte BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)
       ORDER BY p.fecha_esperada_corte ASC`,
      [finca_id]
    );

    urgentes.forEach(p => {
      alertas.push({
        id:      `cosecha-urgente-${p.id}`,
        tipo:    'cosecha_urgente',
        nivel:   'error',
        titulo:  `Cosecha urgente — ${p.variedad}`,
        mensaje: p.dias <= 0
          ? `La cama ${p.cama} (${p.bloque}) debe cosecharse HOY`
          : `La cama ${p.cama} (${p.bloque}) se cosecha en ${p.dias} día${p.dias !== 1 ? 's' : ''}`,
        meta: { variedad: p.variedad, cama: p.cama, bloque: p.bloque, fecha: p.fecha_esperada_corte, color: p.color_principal },
        link: '/produccion/cosechas',
        link_label: 'Ir a cosechas',
      });
    });

    // ── 2. Cosechas próximas (3-7 días) ─────────────────
    const [proximas] = await pool.query(
      `SELECT p.id, p.fecha_esperada_corte,
              DATEDIFF(p.fecha_esperada_corte, CURDATE()) AS dias,
              v.nombre AS variedad, v.color_principal,
              c.codigo AS cama, b.nombre AS bloque,
              p.num_tallos_esperados
       FROM pinches p
       JOIN camas c ON c.id = p.cama_id
       JOIN bloques b ON b.id = c.bloque_id
       JOIN variedades v ON v.id = p.variedad_id
       WHERE b.finca_id = ?
         AND p.fecha_esperada_corte BETWEEN DATE_ADD(CURDATE(), INTERVAL 3 DAY)
                                       AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
       ORDER BY p.fecha_esperada_corte ASC`,
      [finca_id]
    );

    // Agrupar por fecha
    const proximasPorFecha = proximas.reduce((acc, p) => {
      const key = p.fecha_esperada_corte;
      if (!acc[key]) acc[key] = { fecha: key, dias: p.dias, items: [] };
      acc[key].items.push(p);
      return acc;
    }, {});

    Object.values(proximasPorFecha).forEach(grupo => {
      alertas.push({
        id:      `cosecha-proxima-${grupo.fecha}`,
        tipo:    'cosecha_proxima',
        nivel:   'warning',
        titulo:  `${grupo.items.length} cama${grupo.items.length !== 1 ? 's' : ''} a cosechar en ${grupo.dias} días`,
        mensaje: grupo.items.map(i => `${i.variedad} — ${i.bloque} cama ${i.cama}`).join(', '),
        meta:    { fecha: grupo.fecha, camas: grupo.items },
        link:    '/produccion/proyeccion',
        link_label: 'Ver proyección',
      });
    });

    // ── 3. Stock bajo por variedad (< 10 bunches en frío) ─
    const [stockBajo] = await pool.query(
      `SELECT v.nombre AS variedad, v.color_principal,
              COUNT(b.id) AS total_bunches,
              SUM(b.num_tallos) AS total_tallos
       FROM bunches b
       JOIN variedades v ON v.id = b.variedad_id
       WHERE b.finca_id = ? AND b.estado = 'en_frio'
       GROUP BY v.id, v.nombre, v.color_principal
       HAVING total_bunches < 10
       ORDER BY total_bunches ASC`,
      [finca_id]
    );

    stockBajo.forEach(s => {
      alertas.push({
        id:      `stock-bajo-${s.variedad.replace(/\s/g,'-')}`,
        tipo:    s.total_bunches === 0 ? 'sin_stock' : 'stock_bajo',
        nivel:   s.total_bunches === 0 ? 'error' : 'warning',
        titulo:  s.total_bunches === 0
          ? `Sin stock — ${s.variedad}`
          : `Stock bajo — ${s.variedad}`,
        mensaje: s.total_bunches === 0
          ? `No hay bunches de ${s.variedad} en el cuarto frío`
          : `Solo quedan ${s.total_bunches} bunches (${s.total_tallos} tallos) en frío`,
        meta:    { variedad: s.variedad, bunches: s.total_bunches, tallos: s.total_tallos, color: s.color_principal },
        link:    '/bunches',
        link_label: 'Ver inventario',
      });
    });

    // ── 4. Órdenes confirmadas sin picking > 24h ─────────
    const [sinPicking] = await pool.query(
      `SELECT o.id, o.numero, o.fecha_orden, cl.nombre AS cliente,
              TIMESTAMPDIFF(HOUR, o.updated_at, NOW()) AS horas_sin_avance
       FROM ordenes o
       JOIN clientes cl ON cl.id = o.cliente_id
       WHERE o.finca_id = ?
         AND o.estado = 'confirmada'
         AND o.updated_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY o.fecha_orden ASC`,
      [finca_id]
    );

    sinPicking.forEach(o => {
      alertas.push({
        id:      `orden-sin-picking-${o.id}`,
        tipo:    'orden_sin_picking',
        nivel:   'warning',
        titulo:  `Orden sin picking — ${o.numero}`,
        mensaje: `La orden de ${o.cliente} lleva ${Math.floor(o.horas_sin_avance)}h sin avance de picking`,
        meta:    { orden_id: o.id, numero: o.numero, cliente: o.cliente },
        link:    '/ventas/picking',
        link_label: 'Ir a picking',
      });
    });

    // ── 5. Bajas excesivas de bunches (últimos 7 días) ───
    const [[bajas]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM bunches b
       WHERE b.finca_id = ? AND b.estado = 'baja'
         AND b.updated_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
      [finca_id]
    );

    if (bajas.total >= 20) {
      alertas.push({
        id:      `bajas-excesivas`,
        tipo:    'bunch_baja',
        nivel:   'warning',
        titulo:  `Alta merma — ${bajas.total} bajas esta semana`,
        mensaje: `Se registraron ${bajas.total} bunches dados de baja en los últimos 7 días`,
        meta:    { total: bajas.total },
        link:    '/bunches',
        link_label: 'Ver bunches',
      });
    }

    // ── Ordenar: errors primero, luego warnings ──────────
    alertas.sort((a, b) => {
      const orden = { error: 0, warning: 1, info: 2 };
      return (orden[a.nivel] ?? 2) - (orden[b.nivel] ?? 2);
    });

    res.json({
      total:    alertas.length,
      errores:  alertas.filter(a => a.nivel === 'error').length,
      warnings: alertas.filter(a => a.nivel === 'warning').length,
      alertas,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getNotificaciones };
