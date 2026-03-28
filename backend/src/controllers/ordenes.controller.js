const { pool } = require('../config/database');
const { generarNumeroOrden, proximoSecuencialOrden } = require('../utils/generators');

// ═══════════════════════════════════════════════════════════
//  CLIENTES
// ═══════════════════════════════════════════════════════════

async function listarClientes(req, res, next) {
  try {
    const { tipo, activo = 1 } = req.query;
    let q = `SELECT * FROM clientes WHERE empresa_id = ? AND activo = ?`;
    const params = [req.user.empresaId, activo];
    if (tipo) { q += ` AND tipo = ?`; params.push(tipo); }
    q += ` ORDER BY nombre`;
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function crearCliente(req, res, next) {
  try {
    const { nombre, razon_social, ruc_tax_id, tipo, pais, ciudad, direccion,
            email, telefono, contacto_nombre, credito_dias } = req.body;
    const [r] = await pool.query(
      `INSERT INTO clientes (empresa_id, nombre, razon_social, ruc_tax_id, tipo, pais,
                              ciudad, direccion, email, telefono, contacto_nombre, credito_dias)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.empresaId, nombre, razon_social || null, ruc_tax_id || null, tipo,
       pais || null, ciudad || null, direccion || null, email || null,
       telefono || null, contacto_nombre || null, credito_dias || 0]
    );
    res.status(201).json({ id: r.insertId, message: 'Cliente creado' });
  } catch (err) { next(err); }
}

async function actualizarCliente(req, res, next) {
  try {
    const { nombre, razon_social, ruc_tax_id, tipo, pais, ciudad, direccion,
            email, telefono, contacto_nombre, credito_dias, activo } = req.body;
    await pool.query(
      `UPDATE clientes SET nombre=?, razon_social=?, ruc_tax_id=?, tipo=?, pais=?,
              ciudad=?, direccion=?, email=?, telefono=?, contacto_nombre=?,
              credito_dias=?, activo=? WHERE id=? AND empresa_id=?`,
      [nombre, razon_social, ruc_tax_id, tipo, pais, ciudad, direccion,
       email, telefono, contacto_nombre, credito_dias, activo ?? 1,
       req.params.id, req.user.empresaId]
    );
    res.json({ message: 'Cliente actualizado' });
  } catch (err) { next(err); }
}

// ═══════════════════════════════════════════════════════════
//  ÓRDENES DE VENTA
// ═══════════════════════════════════════════════════════════

async function listarOrdenes(req, res, next) {
  try {
    const { finca_id, estado, canal, cliente_id, fecha_desde, fecha_hasta } = req.query;
    let q = `
      SELECT o.id, o.numero, o.fecha_orden, o.fecha_entrega, o.estado,
             o.canal, o.total, o.moneda,
             c.nombre AS cliente, c.tipo AS cliente_tipo,
             f.nombre AS finca, f.codigo AS finca_codigo,
             u.nombre AS vendedor
      FROM ordenes o
      JOIN clientes c ON c.id = o.cliente_id
      JOIN fincas f ON f.id = o.finca_id
      LEFT JOIN usuarios u ON u.id = o.usuario_vendedor_id
      WHERE o.empresa_id = ?`;
    const params = [req.user.empresaId];

    if (finca_id)    { q += ` AND o.finca_id = ?`;     params.push(finca_id); }
    if (estado)      { q += ` AND o.estado = ?`;        params.push(estado); }
    if (canal)       { q += ` AND o.canal = ?`;         params.push(canal); }
    if (cliente_id)  { q += ` AND o.cliente_id = ?`;   params.push(cliente_id); }
    if (fecha_desde) { q += ` AND o.fecha_orden >= ?`; params.push(fecha_desde); }
    if (fecha_hasta) { q += ` AND o.fecha_orden <= ?`; params.push(fecha_hasta); }

    q += ` ORDER BY o.fecha_orden DESC, o.id DESC`;
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
}

async function obtenerOrden(req, res, next) {
  try {
    const [[orden]] = await pool.query(
      `SELECT o.*, c.nombre AS cliente, c.email AS cliente_email,
              f.nombre AS finca, f.codigo AS finca_codigo
       FROM ordenes o
       JOIN clientes c ON c.id = o.cliente_id
       JOIN fincas f ON f.id = o.finca_id
       WHERE o.id = ? AND o.empresa_id = ?`,
      [req.params.id, req.user.empresaId]
    );
    if (!orden) return res.status(404).json({ message: 'Orden no encontrada' });

    // Items pedidos
    const [items] = await pool.query(
      `SELECT oi.*, v.nombre AS variedad, v.color_principal,
              g.nombre AS grado, l.etiqueta AS longitud
       FROM orden_items oi
       JOIN variedades v ON v.id = oi.variedad_id
       JOIN grados g ON g.id = oi.grado_id
       JOIN longitudes l ON l.id = oi.longitud_id
       WHERE oi.orden_id = ?`,
      [req.params.id]
    );

    // Bunches asignados (picking)
    const [bunches] = await pool.query(
      `SELECT b.id, b.codigo_barras, b.num_tallos, b.estado,
              v.nombre AS variedad, g.nombre AS grado, l.etiqueta AS longitud,
              ob.scanned_at
       FROM orden_bunches ob
       JOIN bunches b ON b.id = ob.bunch_id
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE ob.orden_id = ?`,
      [req.params.id]
    );

    res.json({ ...orden, items, bunches });
  } catch (err) { next(err); }
}

async function crearOrden(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { finca_id, cliente_id, canal, fecha_orden, fecha_entrega, items, notas } = req.body;

    const [[finca]] = await conn.query(`SELECT codigo FROM fincas WHERE id = ?`, [finca_id]);
    const year = new Date(fecha_orden).getFullYear();
    const secuencial = await proximoSecuencialOrden(conn, finca_id, year);
    const numero = generarNumeroOrden({ codigoFinca: finca.codigo, year, secuencial });

    // Calcular totales desde items
    let subtotal = 0;
    for (const item of items) {
      item.subtotal = parseFloat(item.precio_unitario) * parseInt(item.tallos_pedidos);
      subtotal += item.subtotal;
    }

    const [r] = await conn.query(
      `INSERT INTO ordenes (numero, empresa_id, finca_id, cliente_id, canal, fecha_orden,
                             fecha_entrega, moneda, subtotal, total, notas,
                             usuario_creado_id, usuario_vendedor_id)
       VALUES (?,?,?,?,?,?,?,'USD',?,?,?,?,?)`,
      [numero, req.user.empresaId, finca_id, cliente_id, canal,
       fecha_orden, fecha_entrega || null, subtotal, subtotal,
       notas || null, req.user.id, req.user.id]
    );

    // Insertar items
    for (const item of items) {
      await conn.query(
        `INSERT INTO orden_items (orden_id, variedad_id, grado_id, longitud_id,
                                   tallos_pedidos, precio_unitario, subtotal)
         VALUES (?,?,?,?,?,?,?)`,
        [r.insertId, item.variedad_id, item.grado_id, item.longitud_id,
         item.tallos_pedidos, item.precio_unitario, item.subtotal]
      );
    }

    await conn.commit();
    res.status(201).json({ id: r.insertId, numero, message: 'Orden creada' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function cambiarEstadoOrden(req, res, next) {
  try {
    const { estado } = req.body;
    const estados = ['borrador','confirmada','en_picking','lista','despachada','facturada','cancelada'];
    if (!estados.includes(estado)) return res.status(400).json({ message: 'Estado inválido' });

    await pool.query(
      `UPDATE ordenes SET estado = ? WHERE id = ? AND empresa_id = ?`,
      [estado, req.params.id, req.user.empresaId]
    );
    res.json({ message: `Orden actualizada a '${estado}'` });
  } catch (err) { next(err); }
}

// ── PICKING — escanear bunches para asignar a la orden ────
async function pickingEscanear(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { orden_id, codigo_barras } = req.body;

    // Verificar orden
    const [[orden]] = await conn.query(
      `SELECT id, estado, finca_id FROM ordenes WHERE id = ? AND empresa_id = ?`,
      [orden_id, req.user.empresaId]
    );
    if (!orden) return res.status(404).json({ message: 'Orden no encontrada' });
    if (!['confirmada','en_picking'].includes(orden.estado)) {
      return res.status(400).json({ message: `No se puede hacer picking en estado '${orden.estado}'` });
    }

    // Buscar bunch
    const [[bunch]] = await conn.query(
      `SELECT b.id, b.estado, b.finca_id, b.variedad_id, b.grado_id, b.longitud_id, b.num_tallos,
              v.nombre AS variedad, g.nombre AS grado, l.etiqueta AS longitud
       FROM bunches b
       JOIN variedades v ON v.id = b.variedad_id
       JOIN grados g ON g.id = b.grado_id
       JOIN longitudes l ON l.id = b.longitud_id
       WHERE b.codigo_barras = ?`,
      [codigo_barras]
    );

    if (!bunch) return res.status(404).json({ message: 'Código no encontrado', codigo_barras });
    if (bunch.finca_id !== orden.finca_id) return res.status(400).json({ message: 'Bunch de otra finca' });
    if (bunch.estado !== 'en_frio') return res.status(400).json({ message: `Bunch en estado '${bunch.estado}'` });

    // Evitar duplicado
    const [[dup]] = await conn.query(
      `SELECT id FROM orden_bunches WHERE orden_id = ? AND bunch_id = ?`,
      [orden_id, bunch.id]
    );
    if (dup) return res.status(409).json({ message: 'Bunch ya asignado a esta orden', bunch });

    // Asignar bunch a orden
    await conn.query(
      `INSERT INTO orden_bunches (orden_id, bunch_id, usuario_id) VALUES (?,?,?)`,
      [orden_id, bunch.id, req.user.id]
    );

    // Cambiar estado bunch a reservado
    await conn.query(`UPDATE bunches SET estado = 'reservado' WHERE id = ?`, [bunch.id]);
    await conn.query(
      `INSERT INTO bunch_movimientos (bunch_id, estado_anterior, estado_nuevo, motivo, referencia_id, referencia_tipo, usuario_id)
       VALUES (?, 'en_frio', 'reservado', ?, ?, 'orden', ?)`,
      [bunch.id, `Picking orden ${orden_id}`, orden_id, req.user.id]
    );

    // Cambiar orden a en_picking si estaba confirmada
    if (orden.estado === 'confirmada') {
      await conn.query(`UPDATE ordenes SET estado = 'en_picking' WHERE id = ?`, [orden_id]);
    }

    // Actualizar tallos asignados en orden_items
    await conn.query(
      `UPDATE orden_items
       SET tallos_asignados = tallos_asignados + ?
       WHERE orden_id = ? AND variedad_id = ? AND grado_id = ? AND longitud_id = ?`,
      [bunch.num_tallos, orden_id, bunch.variedad_id, bunch.grado_id, bunch.longitud_id]
    );

    await conn.commit();
    res.json({ message: 'Bunch asignado correctamente', bunch });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// ── CAJAS ──────────────────────────────────────────────────
async function crearCaja(req, res, next) {
  try {
    const { orden_id, tipo_caja, bunch_ids } = req.body;
    const codigo = `CAJA-${orden_id}-${Date.now()}`;

    const [r] = await pool.query(
      `INSERT INTO cajas (codigo, orden_id, tipo_caja, num_bunches, usuario_id)
       VALUES (?,?,?,?,?)`,
      [codigo, orden_id, tipo_caja || 'full', bunch_ids.length, req.user.id]
    );

    // Asignar bunches a la caja y marcar como vendidos
    for (const bId of bunch_ids) {
      await pool.query(`INSERT INTO caja_bunches (caja_id, bunch_id) VALUES (?,?)`, [r.insertId, bId]);
      await pool.query(`UPDATE bunches SET estado = 'vendido' WHERE id = ?`, [bId]);
      await pool.query(
        `INSERT INTO bunch_movimientos (bunch_id, estado_anterior, estado_nuevo, motivo, referencia_id, referencia_tipo, usuario_id)
         VALUES (?, 'reservado', 'vendido', ?, ?, 'caja', ?)`,
        [bId, `Empacado en caja ${codigo}`, r.insertId, req.user.id]
      );
    }

    res.status(201).json({ id: r.insertId, codigo, message: 'Caja creada' });
  } catch (err) { next(err); }
}

module.exports = {
  listarClientes, crearCliente, actualizarCliente,
  listarOrdenes, obtenerOrden, crearOrden, cambiarEstadoOrden,
  pickingEscanear, crearCaja,
};
