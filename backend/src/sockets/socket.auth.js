const jwt = require('jsonwebtoken');
const authRepository =
  require('../modules/auth/auth.repository');

const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Bạn chưa đăng nhập!'));
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET
    );

    const permissions =
      await authRepository.findPermissionsByRole(decoded.role);

    socket.user = {
      userId: decoded.userId,
      role: decoded.role?.toUpperCase(),
      permissions: permissions || []
    };
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new Error('Phiên đăng nhập đã hết hạn!'));
    }

    return next(new Error('Token không hợp lệ!'));
  }
};

module.exports = socketAuth;