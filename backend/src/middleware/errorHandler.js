const { validationResult } = require('express-validator');

/** Ejecuta las validaciones de express-validator y corta si hay errores */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }
  next();
}

/** Handler global de errores */
function errorHandler(err, req, res, next) {
  console.error('💥 Error:', err);

  // Errores de MySQL duplicados
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Registro duplicado', detail: err.sqlMessage });
  }

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Error interno del servidor';
  res.status(status).json({ message });
}

module.exports = { validate, errorHandler };
