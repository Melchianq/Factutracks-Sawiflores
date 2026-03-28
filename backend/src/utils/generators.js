/**
 * Generador de código de barras para bunches
 * Formato: [COD_FINCA]-[COD_VARIEDAD]-[FECHA_CORTE]-[GRADO]-[LONGITUD]-[SECUENCIAL]
 * Ejemplo:  ECU01-FREED-20260318-F-60-000542
 */
function generarCodigoBarras({ codigoFinca, codigoVariedad, fechaCorte, codigoGrado, cms, secuencial }) {
  const fecha = fechaCorte.replace(/-/g, '');                      // 20260318
  const varCod = codigoVariedad.substring(0, 5).toUpperCase().replace(/\s/g, '');
  const seq    = String(secuencial).padStart(6, '0');
  const grado  = codigoGrado.charAt(0).toUpperCase();             // F, S, E, N...
  return `${codigoFinca}-${varCod}-${fecha}-${grado}-${cms}-${seq}`;
}

/**
 * Generador de número de orden
 * Formato: [COD_FINCA]-[AÑO]-[SECUENCIAL 6 dígitos]
 * Ejemplo:  ECU01-2026-000123
 */
function generarNumeroOrden({ codigoFinca, year, secuencial }) {
  const seq = String(secuencial).padStart(6, '0');
  return `${codigoFinca}-${year}-${seq}`;
}

/**
 * Retorna el próximo secuencial de bunch para la finca hoy.
 * Se llama con una conexión de pool para hacer la query.
 */
async function proximoSecuencialBunch(conn, fincaId, fechaCorte) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS total FROM bunches WHERE finca_id = ? AND fecha_corte = ?`,
    [fincaId, fechaCorte]
  );
  return (rows[0].total || 0) + 1;
}

/**
 * Retorna el próximo secuencial de orden para la finca en el año dado.
 */
async function proximoSecuencialOrden(conn, fincaId, year) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS total FROM ordenes WHERE finca_id = ? AND YEAR(fecha_orden) = ?`,
    [fincaId, year]
  );
  return (rows[0].total || 0) + 1;
}

module.exports = {
  generarCodigoBarras,
  generarNumeroOrden,
  proximoSecuencialBunch,
  proximoSecuencialOrden,
};
