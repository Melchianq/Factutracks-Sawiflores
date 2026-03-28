/**
 * Middleware de roles.
 * Uso: roles('superadmin', 'admin_finca')
 */
function roles(...allowed) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'No autenticado' });
    }
    if (!allowed.includes(req.user.rol)) {
      return res.status(403).json({
        message: `Rol '${req.user.rol}' no tiene permiso para esta acción`,
      });
    }
    next();
  };
}

module.exports = { roles };
