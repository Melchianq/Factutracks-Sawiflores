const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { pool } = require('../config/database');

// ── LOGIN ──────────────────────────────────────────────────────────────────
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // Buscar usuario + empresa
    const [rows] = await pool.query(
      `SELECT u.*, e.nombre AS empresa_nombre
       FROM usuarios u
       JOIN empresas e ON e.id = u.empresa_id
       WHERE u.email = ? AND u.activo = 1`,
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // ── Verificar suscripción (no aplica a superadmin) ──
    if (user.rol !== 'superadmin') {
      const [[empresa]] = await pool.query(
        `SELECT suscripcion_estado, suscripcion_vence FROM empresas WHERE id = ?`,
        [user.empresa_id]
      );

      const hoy   = new Date();
      const vence = empresa?.suscripcion_vence ? new Date(empresa.suscripcion_vence) : null;

      // Vencida automáticamente
      if (vence && hoy > vence) {
        await pool.query(
          `UPDATE empresas SET suscripcion_estado = 'vencida'
           WHERE id = ? AND suscripcion_estado NOT IN ('vencida','cancelada')`,
          [user.empresa_id]
        );
        return res.status(402).json({
          code:    'SUSCRIPCION_VENCIDA',
          message: 'Tu suscripción ha vencido. Contacta al administrador para renovar.',
          vencio:  empresa.suscripcion_vence,
        });
      }

      if (['vencida','suspendida','cancelada'].includes(empresa?.suscripcion_estado)) {
        return res.status(402).json({
          code:    'SUSCRIPCION_' + (empresa.suscripcion_estado || 'VENCIDA').toUpperCase(),
          message: `Acceso restringido — suscripción ${empresa?.suscripcion_estado}.`,
          estado:  empresa?.suscripcion_estado,
        });
      }
    }

    // Fincas del usuario
    const [fincaRows] = await pool.query(
      `SELECT finca_id FROM usuario_fincas WHERE usuario_id = ?`,
      [user.id]
    );
    const fincas = fincaRows.map(r => r.finca_id);

    // Generar tokens
    const payload = {
      id:        user.id,
      empresaId: user.empresa_id,
      rol:       user.rol,
      fincas,
    };

    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    const refreshToken = jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    });

    // Guardar refresh token (hash)
    const hash = await bcrypt.hash(refreshToken, 8);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at) VALUES (?, ?, ?)`,
      [user.id, hash, expiresAt]
    );

    // Actualizar ultimo_login
    await pool.query(`UPDATE usuarios SET ultimo_login = NOW() WHERE id = ?`, [user.id]);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id:       user.id,
        nombre:   user.nombre,
        apellido: user.apellido,
        email:    user.email,
        rol:      user.rol,
        empresa:  user.empresa_nombre,
        fincas,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ── REFRESH TOKEN ──────────────────────────────────────────────────────────
async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: 'Token requerido' });

    let payload;
    try {
      payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      return res.status(401).json({ message: 'Refresh token inválido o expirado' });
    }

    // Buscar tokens activos del usuario
    const [tokens] = await pool.query(
      `SELECT * FROM refresh_tokens
       WHERE usuario_id = ? AND revocado = 0 AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 5`,
      [payload.id]
    );

    let valid = false;
    for (const t of tokens) {
      if (await bcrypt.compare(refreshToken, t.token_hash)) {
        valid = true;
        break;
      }
    }

    if (!valid) return res.status(401).json({ message: 'Refresh token no encontrado' });

    // Nuevo access token
    const [userRows] = await pool.query(
      `SELECT u.id, u.empresa_id, u.rol FROM usuarios u WHERE u.id = ? AND u.activo = 1`,
      [payload.id]
    );
    if (!userRows.length) return res.status(401).json({ message: 'Usuario inactivo' });

    const user = userRows[0];
    const [fincaRows] = await pool.query(
      `SELECT finca_id FROM usuario_fincas WHERE usuario_id = ?`, [user.id]
    );

    const newPayload = {
      id:        user.id,
      empresaId: user.empresa_id,
      rol:       user.rol,
      fincas:    fincaRows.map(r => r.finca_id),
    };

    const accessToken = jwt.sign(newPayload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
}

// ── LOGOUT ─────────────────────────────────────────────────────────────────
async function logout(req, res, next) {
  try {
    // Revocar todos los refresh tokens del usuario
    await pool.query(
      `UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ?`,
      [req.user.id]
    );
    res.json({ message: 'Sesión cerrada correctamente' });
  } catch (err) {
    next(err);
  }
}

// ── PERFIL ─────────────────────────────────────────────────────────────────
async function perfil(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.email, u.rol, u.telefono,
              u.ultimo_login, e.nombre AS empresa, e.pais
       FROM usuarios u
       JOIN empresas e ON e.id = u.empresa_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Usuario no encontrado' });

    const [fincas] = await pool.query(
      `SELECT f.id, f.nombre, f.codigo, f.pais FROM fincas f
       JOIN usuario_fincas uf ON uf.finca_id = f.id
       WHERE uf.usuario_id = ?`,
      [req.user.id]
    );

    res.json({ ...rows[0], fincas });
  } catch (err) {
    next(err);
  }
}

// ── CAMBIAR PASSWORD ───────────────────────────────────────────────────────
async function cambiarPassword(req, res, next) {
  try {
    const { passwordActual, passwordNuevo } = req.body;

    const [rows] = await pool.query(
      `SELECT password_hash FROM usuarios WHERE id = ?`, [req.user.id]
    );

    const match = await bcrypt.compare(passwordActual, rows[0].password_hash);
    if (!match) return res.status(400).json({ message: 'Contraseña actual incorrecta' });

    const hash = await bcrypt.hash(passwordNuevo, 12);
    await pool.query(`UPDATE usuarios SET password_hash = ? WHERE id = ?`, [hash, req.user.id]);

    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (err) {
    next(err);
  }
}

// ── REGISTRO PÚBLICO ──────────────────────────────────────────────────────────
async function registro(req, res, next) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    const {
      empresa_nombre, pais, ciudad, email_empresa, telefono,
      nombre, apellido, email, password,
    } = req.body

    // Validaciones básicas
    if (!empresa_nombre || !nombre || !apellido || !email || !password) {
      return res.status(422).json({ message: 'Todos los campos obligatorios son requeridos' })
    }
    if (password.length < 8) {
      return res.status(422).json({ message: 'La contraseña debe tener al menos 8 caracteres' })
    }

    // Verificar que el email no exista
    const [[emailExiste]] = await conn.query(
      `SELECT id FROM usuarios WHERE email = ?`, [email]
    )
    if (emailExiste) {
      return res.status(409).json({ message: 'Ya existe una cuenta con ese email' })
    }

    // 1. Crear empresa — empieza en estado 'pendiente' sin trial aún
    //    El superadmin la activa/aprueba desde el panel
    const hasta = new Date()
    hasta.setDate(hasta.getDate() + 30) // 30 días de trial
    const vence = hasta.toISOString().split('T')[0]

    const [empResult] = await conn.query(
      `INSERT INTO empresas
         (nombre, pais, ciudad, email, telefono,
          suscripcion_estado, suscripcion_inicio, suscripcion_vence)
       VALUES (?,?,?,?,?, 'pendiente', CURDATE(), ?)`,
      [empresa_nombre, pais || 'Ecuador', ciudad || null,
       email_empresa || null, telefono || null, vence]
    )
    const empresaId = empResult.insertId

    // 2. Crear usuario admin_finca
    const hash = await bcrypt.hash(password, 12)
    const [userResult] = await conn.query(
      `INSERT INTO usuarios
         (empresa_id, nombre, apellido, email, password_hash, rol)
       VALUES (?,?,?,?,?, 'admin_finca')`,
      [empresaId, nombre, apellido, email, hash]
    )

    await conn.commit()

    res.status(201).json({
      message: 'Empresa registrada correctamente. Un administrador revisará tu solicitud.',
      empresa_id: empresaId,
    })
  } catch (err) {
    await conn.rollback()
    next(err)
  } finally {
    conn.release()
  }
}

module.exports = { login, refresh, logout, perfil, cambiarPassword, registro };
