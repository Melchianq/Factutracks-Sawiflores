/**
 * seed-usuario.js
 * Crea el usuario administrador inicial para el sistema florícola.
 * Uso: node seed-usuario.js
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql  = require('mysql2/promise');

async function seed() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    port:     process.env.DB_PORT     || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'floricola',
  });

  console.log('✅ Conectado a MySQL\n');

  try {
    // ── 1. Empresa ───────────────────────────────────────
    const [empExist] = await conn.query(`SELECT id FROM empresas LIMIT 1`);
    let empresaId;

    if (empExist.length > 0) {
      empresaId = empExist[0].id;
      console.log(`ℹ️  Usando empresa existente (id: ${empresaId})`);
    } else {
      const [emp] = await conn.query(
        `INSERT INTO empresas (nombre, pais, ciudad) VALUES (?, ?, ?)`,
        ['Mi Florícola', 'Ecuador', 'Quito']
      );
      empresaId = emp.insertId;
      console.log(`✅ Empresa creada (id: ${empresaId})`);
    }

    // ── 2. Finca ─────────────────────────────────────────
    const [fincaExist] = await conn.query(`SELECT id FROM fincas WHERE empresa_id = ? LIMIT 1`, [empresaId]);
    let fincaId;

    if (fincaExist.length > 0) {
      fincaId = fincaExist[0].id;
      console.log(`ℹ️  Usando finca existente (id: ${fincaId})`);
    } else {
      const [finca] = await conn.query(
        `INSERT INTO fincas (empresa_id, nombre, codigo, pais, ciudad, zona_horaria)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [empresaId, 'Finca Principal', 'ECU01', 'Ecuador', 'Quito', 'America/Guayaquil']
      );
      fincaId = finca.insertId;
      console.log(`✅ Finca creada (id: ${fincaId})`);
    }

    // ── 3. Usuario admin ──────────────────────────────────
    const [userExist] = await conn.query(
      `SELECT id FROM usuarios WHERE email = ?`, ['admin@floricola.com']
    );

    if (userExist.length > 0) {
      console.log(`ℹ️  El usuario admin@floricola.com ya existe — no se creó de nuevo`);
    } else {
      const hash = await bcrypt.hash('Admin1234', 12);
      const [user] = await conn.query(
        `INSERT INTO usuarios (empresa_id, nombre, apellido, email, password_hash, rol)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [empresaId, 'Admin', 'Sistema', 'admin@floricola.com', hash, 'superadmin']
      );

      // Asignar finca al usuario
      await conn.query(
        `INSERT INTO usuario_fincas (usuario_id, finca_id) VALUES (?, ?)`,
        [user.insertId, fincaId]
      );

      console.log(`✅ Usuario creado (id: ${user.insertId})`);
    }

    // ── Resumen ───────────────────────────────────────────
    console.log('\n══════════════════════════════════════════');
    console.log('  CREDENCIALES DE ACCESO');
    console.log('══════════════════════════════════════════');
    console.log('  URL:        http://localhost:5173');
    console.log('  Email:      admin@floricola.com');
    console.log('  Contraseña: Admin1234');
    console.log('══════════════════════════════════════════');
    console.log('  ⚠️  Cambia la contraseña después de entrar\n');

  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await conn.end();
  }
}

seed();
