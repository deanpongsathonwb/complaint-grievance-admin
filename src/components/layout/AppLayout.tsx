import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ROUTES, UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { UserRole } from '../../types/domain.types';
import { cn } from '../../utils/cn';
import { getRoleLabel } from '../../utils/format';
import { getAvatarUrl, getSystemLogoUrl } from '../../utils/images';
import { TopSyncBar } from '../feedback/LoadingState';
import { Button } from '../ui/Button';

interface NavItem {
  to: string;
  label: string;
}

const ROLE_MENUS: Record<UserRole, NavItem[]> = {
  teacher: [
    { to: ROUTES.TEACHER_ATTENDANCE, label: UI.navigation.teacherAttendance },
    { to: ROUTES.TEACHER_HISTORY, label: UI.navigation.teacherHistory },
    { to: ROUTES.TEACHER_EVIDENCE, label: UI.navigation.teacherEvidence },
  ],
  student: [
    { to: ROUTES.STUDENT_SUMMARY, label: UI.navigation.studentSummary },
    { to: ROUTES.STUDENT_SUBMIT_EVIDENCE, label: UI.navigation.studentSubmitEvidence },
    { to: ROUTES.STUDENT_EVIDENCE_STATUS, label: UI.navigation.studentEvidenceStatus },
  ],
  admin: [
    { to: ROUTES.ADMIN_OVERVIEW, label: UI.navigation.adminOverview },
    { to: ROUTES.ADMIN_STUDENTS, label: UI.navigation.adminStudents },
    { to: ROUTES.ADMIN_SETTINGS, label: UI.navigation.adminSettings },
  ],
};

export function AppLayout() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const logout = useAuthStore((state) => state.logout);
  const settings = useAppStore((state) => state.settings);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const isRefreshing = useAppStore((state) => state.isRefreshing);
  const showToast = useUiStore((state) => state.showToast);
  const navigate = useNavigate();
  const location = useLocation();

  if (!currentUser) {
    return null;
  }

  const menus = ROLE_MENUS[currentUser.role];
  const currentMenu = menus.find((m) => m.to === location.pathname);
  const headerTitle = currentMenu?.label ?? UI.system.name;

  const handleLogout = () => {
    logout();
    showToast(UI.auth.logoutSuccess, 'info');
    navigate(ROUTES.LOGIN);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white">
        <div>
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
            <img
              src={getSystemLogoUrl()}
              alt={UI.system.logoAlt}
              className="h-9 w-9 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 leading-snug">
                {UI.system.name}
              </div>
              <div className="text-xs text-slate-500 leading-snug">
                {settings.systemOwner}
              </div>
            </div>
          </div>

          <nav className="space-y-1 p-3">
            {menus.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-3 mb-3">
            <img
              src={getAvatarUrl(currentUser.avatarKey, currentUser.avatarUrl)}
              alt={currentUser.fullName}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 leading-snug">
                {currentUser.fullName}
              </div>
              <div className="text-xs text-slate-500 leading-snug">
                {getRoleLabel(currentUser.role)}
              </div>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleLogout}
            className="w-full"
          >
            {UI.common.logout}
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-8">
          <h1 className="text-lg font-semibold text-slate-900">{headerTitle}</h1>
          <div className="flex items-center gap-3">
            <TopSyncBar visible={isHydrated && isRefreshing} />
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
              <span>{UI.common.academicYearLabel}</span>
              <span>{settings.academicYear}</span>
              <span>{UI.common.slashSeparator}</span>
              <span>{UI.common.semesterLabel}</span>
              <span>{settings.semester}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
