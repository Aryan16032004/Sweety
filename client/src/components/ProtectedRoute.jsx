import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Redirects unauthenticated visitors to /login and optionally restricts routes by user role.
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role || 'patient')) {
    const fallbackPath = user?.role === 'doctor' ? '/doctor' : '/';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
}
