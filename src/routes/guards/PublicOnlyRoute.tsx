import { type ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { useAuthStore } from '../../stores/auth.store';
import { isSetupRequired } from '../../utils/runtimeEnv';

interface PublicOnlyRouteProps {
  children?: ReactNode;
}

export function PublicOnlyRoute({ children }: PublicOnlyRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isSetupRequired()) {
    return <Navigate to={ROUTES.ADMIN.SETUP} replace />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
