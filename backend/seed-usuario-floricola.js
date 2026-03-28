/**
 * seed-usuario-floricola.js
 * Crea un usuario admin para la empresa "Mi Florícola" existente.
 * Uso: node seed-usuario-floricola.js
 */

require('dotenv').config()
const bcrypt = require('bcryptjs')
const mysql  = require('mysql2/promise')

async function seed() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    port:     process.env.DB_PORT     || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'floricola_db',
  })

  console.log('✅ Conectado a MySQL\n')

  try {
    // Buscar la empresa "Mi Florícola"
    const [empresas] = await conn.query(
      `SELECT id, nombre, suscripcion_estado FROM empresas WHERE nombre LIKE '%Flor%' LIMIT 5`
    )

    if (!empresas.length) {
      console.log('❌ No se encontró ninguna empresa. Ejecuta seed-usuario.js primero.')
      return
    }

    // Mostrar empresas encontradas
    console.log('Empresas encontradas:')
    empresas.forEach(e => console.log(`  [${e.id}] ${e.nombre} — ${e.suscripcion_estado}`))
    console.log()

    const empresa = empresas[0]

    // Verificar si ya existe el usuario
    const [existe] = await conn.query(
      `SELECT id, email FROM usuarios WHERE empresa_id = ? AND rol = 'admin_finca'`,
      [empresa.id]
    )

    if (existe.length) {
      console.log(`ℹ️  Ya existe un admin para ${empresa.nombre}:`)
      existe.forEach(u => console.log(`   Email: ${u.email}`))
      console.log()
    }

    // Crear el usuario de prueba
    const email    = 'admin@mifloricola.com'
    const password = 'Floricola2024'

    const [yaExiste] = await conn.query(
      `SELECT id FROM usuarios WHERE email = ?`, [email]
    )

    if (yaExiste.length) {
      console.log(`ℹ️  El usuario ${email} ya existe — no se creó de nuevo`)
    } else {
      const hash = await bcrypt.hash(password, 12)
      const [user] = await conn.query(
        `INSERT INTO usuarios (empresa_id, nombre, apellido, email, password_hash, rol)
         VALUES (?, 'Admin', 'Florícola', ?, ?, 'admin_finca')`,
        [empresa.id, email, hash]
      )

      // Asignar finca si existe
      const [fincas] = await conn.query(
        `SELECT id FROM fincas WHERE empresa_id = ? LIMIT 1`, [empresa.id]
      )
      if (fincas.length) {
        await conn.query(
          `INSERT IGNORE INTO usuario_fincas (usuario_id, finca_id) VALUES (?,?)`,
          [user.insertId, fincas[0].id]
        )
      }

      // Activar suscripción si está pendiente
      if (['pendiente', 'trial'].includes(empresa.suscripcion_estado)) {
        const hasta = new Date()
        hasta.setDate(hasta.getDate() + 30)
        await conn.query(
          `UPDATE empresas SET
             suscripcion_estado = 'trial',
             suscripcion_vence  = ?
           WHERE id = ?`,
          [hasta.toISOString().split('T')[0], empresa.id]
        )
        console.log(`✅ Suscripción activada — trial hasta ${hasta.toISOString().split('T')[0]}`)
      }

      console.log(`✅ Usuario creado para ${empresa.nombre}`)
    }

    console.log('\n══════════════════════════════════════════')
    console.log('  CREDENCIALES — Mi Florícola')
    console.log('══════════════════════════════════════════')
    console.log(`  URL:        http://localhost:5173`)
    console.log(`  Email:      ${email}`)
    console.log(`  Contraseña: ${password}`)
    console.log(`  Rol:        Admin Finca`)
    console.log('══════════════════════════════════════════\n')

  } catch (err) {
    console.error('❌ Error:', err.message)
  } finally {
    await conn.end()
  }
}

seed()
