import { Navigate, Outlet } from 'react-router';
import { ROUTES } from '../../constants';
import { useAuthStore } from '../../stores/auth.store';
import type { UserRole } from '../../types/domain.types';

const ROLE_HOME: Record<UserRole, string> = {
  teacher: ROUTES.TEACHER_ATTENDANCE,
  student: ROUTES.STUDENT_SUMMARY,
  admin: ROUTES.ADMIN_OVERVIEW,
};

export function PublicOnlyRoute() {
  const currentUser = useAuthStore((state) => state.currentUser);
  if (currentUser) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />;
  }
  return <Outlet />;
}

export function RoleGuard({ allowedRole }: { allowedRole: UserRole }) {
  const currentUser = useAuthStore((state) => state.currentUser);
  if (!currentUser) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }
  if (currentUser.role !== allowedRole) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />;
  }
  return <Outlet />;
}
