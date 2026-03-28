/**
 * cronSuscripciones.js
 * Suspende automáticamente empresas cuya suscripción venció.
 * Se ejecuta una vez al día al arrancar el servidor y luego cada 24h.
 */

const { pool } = require('../config/database')

async function verificarSuscripciones() {
  try {
    // 1. Suspender empresas vencidas
    const [resultado] = await pool.query(
      `UPDATE empresas
       SET suscripcion_estado = 'vencida'
       WHERE suscripcion_vence < CURDATE()
         AND suscripcion_estado IN ('activa', 'trial')`
    )

    if (resultado.affectedRows > 0) {
      console.log(`⏰ Cron suscripciones: ${resultado.affectedRows} empresa(s) marcadas como vencidas`)
    }

    // 2. Log de empresas próximas a vencer (aviso en consola)
    const [proximas] = await pool.query(
      `SELECT nombre, suscripcion_vence,
              DATEDIFF(suscripcion_vence, CURDATE()) AS dias_restantes
       FROM empresas
       WHERE suscripcion_estado IN ('activa','trial')
         AND DATEDIFF(suscripcion_vence, CURDATE()) BETWEEN 0 AND 5`
    )

    if (proximas.length > 0) {
      console.log(`⚠️  Empresas próximas a vencer:`)
      proximas.forEach(e => {
        console.log(`   • ${e.nombre} — vence el ${e.suscripcion_vence} (${e.dias_restantes}d)`)
      })
    }

  } catch (err) {
    console.error('❌ Error en cron de suscripciones:', err.message)
  }
}

function iniciarCron() {
  const INTERVALO_MS = 24 * 60 * 60 * 1000 // 24 horas

  // Ejecutar al inicio
  verificarSuscripciones()

  // Luego cada 24h
  setInterval(verificarSuscripciones, INTERVALO_MS)

  console.log('⏰ Cron de suscripciones iniciado (cada 24h)')
}

module.exports = { iniciarCron, verificarSuscripciones }
