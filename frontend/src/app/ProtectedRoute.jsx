import { Navigate } from 'react-router-dom';
import { useAuth } from '../features/auth/store/authContext';

const ProtectedRoute = ({
  children,
  roles,
  permissions
}) => {
  const {
    token,
    user,
    hasPermission
  } = useAuth();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (
    roles?.length &&
    !roles.some(role =>
      role.toLowerCase() ===
      user?.role?.toLowerCase()
    )
  ) {
    return <Navigate to="/" replace />;
  }

  if (
    permissions?.length &&
    !permissions.some(permission =>
      hasPermission(permission)
    )
  ) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
