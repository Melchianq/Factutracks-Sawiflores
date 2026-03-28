const jwt = require('jsonwebtoken');

/**
 * Verifica el JWT del header Authorization: Bearer <token>
 * Adjunta req.user con { id, empresaId, rol, fincas: [ids] }
 */
function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token no proporcionado' });
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expirado', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ message: 'Token inválido' });
  }
}

/**
 * Verifica que el usuario tiene acceso a la finca solicitada.
 * La finca_id debe venir en req.params.fincaId o req.body.finca_id
 */
function fincaAccess(req, res, next) {
  const { user } = req;
  if (user.rol === 'superadmin') return next(); // superadmin ve todo

  const fincaId = parseInt(req.params.fincaId || req.body.finca_id);
  if (!fincaId) return next();

  if (!user.fincas || !user.fincas.includes(fincaId)) {
    return res.status(403).json({ message: 'Sin acceso a esta finca' });
  }
  next();
}

module.exports = { authMiddleware, fincaAccess };
