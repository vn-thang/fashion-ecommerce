const authorize = (...roles) => {
  return (req, res, next) => {

    if (!req.user || !req.user.role) {
      return res.status(403).json({
        message: 'Bạn không có quyền truy cập!'
      });
    }
    const userRole = req.user.role.toUpperCase();
    const allowedRoles = roles.map(role => role.toUpperCase());

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        message: 'Bạn không có quyền truy cập!'
      });
    }

    next();
  };
};

const authorizePermission = (...permissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Bạn chưa đăng nhập!'
      });
    }

    const userPermissions = req.user.permissions || [];
    const hasWildcard =
      userPermissions.includes('*');
    const hasPermission = permissions.some(permission =>
      userPermissions.includes(permission)
    );

    if (!hasWildcard && !hasPermission) {
      return res.status(403).json({
        message: 'Bạn không có quyền truy cập!'
      });
    }

    next();
  };
};

module.exports = authorize;
module.exports.authorizePermission = authorizePermission;