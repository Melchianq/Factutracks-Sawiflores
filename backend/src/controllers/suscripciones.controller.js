const { pool } = require('../config/database')

const PRECIO_MENSUAL   = 49
const DIAS_SUSCRIPCION = 30

// ══════════════════════════════════════════════════════════
//  MIDDLEWARE — verificar suscripción en cada request
// ══════════════════════════════════════════════════════════
async function checkSuscripcion(req, res, next) {
  try {
    if (req.user?.rol === 'superadmin') return next()

    const [[empresa]] = await pool.query(
      `SELECT id, suscripcion_estado, suscripcion_vence FROM empresas WHERE id = ?`,
      [req.user?.empresaId]
    )

    if (!empresa) return res.status(403).json({ message: 'Empresa no encontrada' })

    const hoy   = new Date()
    const vence = empresa.suscripcion_vence ? new Date(empresa.suscripcion_vence) : null

    if (vence && hoy > vence) {
      await pool.query(
        `UPDATE empresas SET suscripcion_estado = 'vencida'
         WHERE id = ? AND suscripcion_estado NOT IN ('vencida','cancelada')`,
        [empresa.id]
      )
      return res.status(402).json({
        code:   'SUSCRIPCION_VENCIDA',
        message:'Suscripción vencida.',
        vencio: empresa.suscripcion_vence,
      })
    }

    if (['vencida','suspendida','cancelada','pendiente'].includes(empresa.suscripcion_estado)) {
      const mensajes = {
        vencida:    'Tu suscripción ha vencido. Contacta al administrador para renovar.',
        suspendida: 'Tu cuenta ha sido suspendida. Contacta al soporte.',
        cancelada:  'Tu suscripción fue cancelada.',
        pendiente:  'Tu cuenta está pendiente de aprobación. Te notificaremos cuando esté activa.',
      }
      return res.status(402).json({
        code:    'SUSCRIPCION_' + empresa.suscripcion_estado.toUpperCase(),
        message: mensajes[empresa.suscripcion_estado],
        estado:  empresa.suscripcion_estado,
      })
    }

    next()
  } catch (err) { next(err) }
}

// ══════════════════════════════════════════════════════════
//  CONTROLLER — solo superadmin
// ══════════════════════════════════════════════════════════
async function listarEmpresas(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT e.id, e.nombre, e.pais, e.activo,
              e.suscripcion_estado, e.suscripcion_inicio,
              e.suscripcion_vence, e.suscripcion_nota,
              DATEDIFF(e.suscripcion_vence, CURDATE()) AS dias_restantes,
              (SELECT COUNT(*) FROM usuarios u WHERE u.empresa_id = e.id AND u.activo = 1) AS total_usuarios,
              (SELECT COUNT(*) FROM fincas   f WHERE f.empresa_id = e.id AND f.activo = 1) AS total_fincas,
              (SELECT MAX(sp.fecha_pago) FROM suscripcion_pagos sp
               WHERE sp.empresa_id = e.id AND sp.estado = 'confirmado') AS ultimo_pago
       FROM empresas e ORDER BY e.suscripcion_vence ASC`
    )
    res.json(rows)
  } catch (err) { next(err) }
}

async function detalleEmpresa(req, res, next) {
  try {
    const [[empresa]] = await pool.query(
      `SELECT e.*, DATEDIFF(e.suscripcion_vence, CURDATE()) AS dias_restantes
       FROM empresas e WHERE e.id = ?`,
      [req.params.empresaId]
    )
    if (!empresa) return res.status(404).json({ message: 'Empresa no encontrada' })

    const [pagos] = await pool.query(
      `SELECT sp.*, u.nombre AS registrado_por_nombre
       FROM suscripcion_pagos sp
       LEFT JOIN usuarios u ON u.id = sp.registrado_por
       WHERE sp.empresa_id = ? ORDER BY sp.fecha_pago DESC`,
      [req.params.empresaId]
    )
    res.json({ empresa, pagos })
  } catch (err) { next(err) }
}

async function registrarPago(req, res, next) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const { empresa_id, fecha_pago, metodo_pago, referencia, notas } = req.body

    const desde = new Date(fecha_pago)
    const hasta = new Date(fecha_pago)
    hasta.setDate(hasta.getDate() + DIAS_SUSCRIPCION)
    const periodoDesde = desde.toISOString().split('T')[0]
    const periodoHasta = hasta.toISOString().split('T')[0]

    const [r] = await conn.query(
      `INSERT INTO suscripcion_pagos
         (empresa_id, fecha_pago, monto, periodo_desde, periodo_hasta,
          metodo_pago, referencia, estado, notas, registrado_por)
       VALUES (?,?,?,?,?,?,?,'confirmado',?,?)`,
      [empresa_id, fecha_pago, PRECIO_MENSUAL, periodoDesde, periodoHasta,
       metodo_pago||null, referencia||null, notas||null, req.user.id]
    )

    await conn.query(
      `UPDATE empresas SET
         suscripcion_estado = 'activa',
         suscripcion_inicio = ?,
         suscripcion_vence  = ?,
         suscripcion_nota   = NULL
       WHERE id = ?`,
      [periodoDesde, periodoHasta, empresa_id]
    )

    await conn.commit()
    res.status(201).json({
      id:            r.insertId,
      periodo_hasta: periodoHasta,
      message:       `Pago registrado. Activa hasta ${periodoHasta}`,
    })
  } catch (err) {
    await conn.rollback()
    next(err)
  } finally { conn.release() }
}

async function cambiarEstado(req, res, next) {
  try {
    const { estado, nota, vence } = req.body
    await pool.query(
      `UPDATE empresas SET
         suscripcion_estado = ?,
         suscripcion_nota   = ?,
         suscripcion_vence  = COALESCE(?, suscripcion_vence)
       WHERE id = ?`,
      [estado, nota||null, vence||null, req.params.empresaId]
    )
    res.json({ message: 'Estado actualizado' })
  } catch (err) { next(err) }
}

async function crearEmpresa(req, res, next) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const { nombre, pais, ciudad, ruc_tax_id, email, telefono, dias_trial = 30 } = req.body

    const hasta = new Date()
    hasta.setDate(hasta.getDate() + parseInt(dias_trial))
    const vence = hasta.toISOString().split('T')[0]

    const [r] = await conn.query(
      `INSERT INTO empresas (nombre, pais, ciudad, ruc_tax_id, email, telefono,
                              suscripcion_estado, suscripcion_inicio, suscripcion_vence)
       VALUES (?,?,?,?,?,?,'trial', CURDATE(), ?)`,
      [nombre, pais, ciudad||null, ruc_tax_id||null, email||null, telefono||null, vence]
    )

    await conn.commit()
    res.status(201).json({ id: r.insertId, vence, message: `Empresa creada. Trial hasta ${vence}` })
  } catch (err) {
    await conn.rollback()
    next(err)
  } finally { conn.release() }
}

module.exports = {
  checkSuscripcion,
  listarEmpresas,
  detalleEmpresa,
  registrarPago,
  cambiarEstado,
  crearEmpresa,
  PRECIO_MENSUAL,
  DIAS_SUSCRIPCION,
}
