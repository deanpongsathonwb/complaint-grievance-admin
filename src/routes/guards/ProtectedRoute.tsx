import { Navigate, Outlet } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { useAuthStore } from '../../stores/auth.store';
import type { UserRole } from '../../types/common.types';
import { isSetupRequired } from '../../utils/runtimeEnv';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUser = useAuthStore((s) => s.currentUser);

  if (isSetupRequired()) {
    return <Navigate to={ROUTES.ADMIN.SETUP} replace />;
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to={ROUTES.ADMIN.LOGIN} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />;
  }

  return <Outlet />;
}
