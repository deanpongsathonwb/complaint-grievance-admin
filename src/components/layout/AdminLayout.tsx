import { useEffect, useRef, useState } from 'react';
import { matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { IconName } from '../../constants/icons';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { getLogoDataUri } from '../../utils/logo';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { UserRole } from '../../types/common.types';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useScrollToTopOnNavigate } from '../../hooks/useScrollToTopOnNavigate';
import { formatThaiDateTime } from '../../utils/date';
import { resolveImageById } from '../../utils/images';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../common/AppIcon';

interface NavMenuItem {
  to: string;
  label: string;
  icon: IconName;
  roles: UserRole[];
}

const ADMIN_NAV_ITEMS: NavMenuItem[] = [
  {
    to: ROUTES.ADMIN.DASHBOARD,
    label: ui.adminNav.dashboard,
    icon: 'dashboard',
    roles: ['complaint_officer', 'assigned_officer', 'admin'],
  },
  {
    to: ROUTES.ADMIN.COMPLAINTS,
    label: ui.adminNav.complaints,
    icon: 'clipboardList',
    roles: ['complaint_officer', 'admin'],
  },
  {
    to: ROUTES.ADMIN.ASSIGNMENTS,
    label: ui.adminNav.assignments,
    icon: 'send',
    roles: ['complaint_officer'],
  },
  {
    to: ROUTES.ADMIN.MY_TASKS,
    label: ui.adminNav.myTasks,
    icon: 'listChecks',
    roles: ['assigned_officer'],
  },
  {
    to: ROUTES.ADMIN.PROGRESS,
    label: ui.adminNav.progress,
    icon: 'clipboardCheck',
    roles: ['assigned_officer'],
  },
  {
    to: ROUTES.ADMIN.DEPARTMENTS,
    label: ui.adminNav.departments,
    icon: 'building',
    roles: ['admin'],
  },
  {
    to: ROUTES.ADMIN.OFFICERS,
    label: ui.adminNav.officers,
    icon: 'userCheck',
    roles: ['admin'],
  },
  {
    to: ROUTES.ADMIN.CATEGORIES,
    label: ui.adminNav.categories,
    icon: 'folderKanban',
    roles: ['admin'],
  },
  {
    to: ROUTES.ADMIN.REPORTS,
    label: ui.adminNav.reports,
    icon: 'barChart',
    roles: ['complaint_officer', 'admin'],
  },
  {
    to: ROUTES.ADMIN.USERS,
    label: ui.adminNav.users,
    icon: 'users',
    roles: ['admin'],
  },
  {
    to: ROUTES.ADMIN.AUDIT_LOGS,
    label: ui.adminNav.auditLogs,
    icon: 'history',
    roles: ['admin'],
  },
  {
    to: ROUTES.ADMIN.SETTINGS,
    label: ui.adminNav.settings,
    icon: 'settings',
    roles: ['admin'],
  },
];

function resolvePageTitle(pathname: string): string {
  const matchedNav = ADMIN_NAV_ITEMS.find((item) => item.to === pathname);
  if (matchedNav) return matchedNav.label;
  if (matchPath(ROUTES.ADMIN.COMPLAINT_DETAIL, pathname)) {
    return ui.adminNav.complaintDetail;
  }
  if (pathname === ROUTES.ADMIN.NOTIFICATIONS) {
    return ui.adminNav.notifications;
  }
  return ui.adminNav.dashboard;
}

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const settings = useAppStore((s) => s.settings);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markNotificationUnread = useAppStore((s) => s.markNotificationUnread);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const dismissNotification = useAppStore((s) => s.dismissNotification);
  const clearAllNotifications = useAppStore((s) => s.clearAllNotifications);
  const isMobileSidebarOpen = useUiStore((s) => s.isMobileSidebarOpen);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const [notiOpen, setNotiOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const notiRef = useRef<HTMLDivElement>(null);
  useScrollLock(isMobileSidebarOpen);
  useScrollToTopOnNavigate(mainRef);

  useEffect(() => {
    setMobileSidebarOpen(false);
    setNotiOpen(false);
  }, [location.pathname, setMobileSidebarOpen]);

  useEffect(() => {
    if (!notiOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notiRef.current && !notiRef.current.contains(e.target as Node)) {
        setNotiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notiOpen]);

  useEffect(() => {
    if (!isMobileSidebarOpen && !notiOpen) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSidebarOpen(false);
        setNotiOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen, notiOpen, setMobileSidebarOpen]);

  if (!currentUser) return null;

  const visibleMenu = ADMIN_NAV_ITEMS.filter((item) => item.roles.includes(currentUser.role));
  const activeTitle = resolvePageTitle(location.pathname);

  const userNotifications = notifications
    .filter((n) => n.recipientUserId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const unreadCount = userNotifications.filter((n) => !n.isRead).length;
  const avatarImg = resolveImageById(currentUser.avatarId);

  const handleLogout = () => {
    logout();
    navigate(ROUTES.ADMIN.LOGIN, { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-slate-900 text-slate-100">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-4 py-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src={getLogoDataUri()}
            alt={ui.system.logoAlt}
            className="h-9 w-9 shrink-0 rounded-lg"
          />
          <div className="min-w-0 flex-1">
            <p className="text-balance text-sm font-bold leading-snug text-white">
              {segmentThaiText(ui.system.name)}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-slate-400">
              {segmentThaiText(settings.systemOwner)}
            </p>
          </div>
        </div>
        {isMobileSidebarOpen && (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label={ui.common.actions.close}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <AppIcon name="x" className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav
        aria-label={ui.adminNav.dashboard}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4"
      >
        {visibleMenu.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <AppIcon name={item.icon} className="h-4 w-4 shrink-0" />
            <span className="leading-snug">{segmentThaiText(item.label)}</span>
          </NavLink>
        ))}
      </nav>

      {/* Single source of user profile & logout interaction in bottom-left sidebar footer */}
      <div className="shrink-0 border-t border-slate-800 p-4">
        <div className="flex items-center gap-3">
          {avatarImg ? (
            <img
              src={avatarImg.url}
              alt={currentUser.fullName}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-slate-700"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">
              {currentUser.fullName.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug text-white">
              {segmentThaiText(currentUser.fullName)}
            </p>
            <p className="text-xs leading-snug text-slate-400">
              {segmentThaiText(ui.roles[currentUser.role])}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <AppIcon name="logout" className="h-4 w-4" />
          <span>{ui.common.actions.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-900 focus:px-4 focus:py-2 focus:text-white"
      >
        {ui.system.skipToContent}
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-800 lg:block">
        {sidebarContent}
      </aside>

      <div
        aria-hidden={!isMobileSidebarOpen}
        className={`fixed inset-0 z-40 flex lg:hidden ${
          isMobileSidebarOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
      >
        <div
          className={`fixed inset-0 bg-slate-950/75 ${
            isMobileSidebarOpen ? 'opacity-100 transition-opacity duration-200' : 'opacity-0'
          }`}
          onClick={() => setMobileSidebarOpen(false)}
        />
        <aside
          className={`relative z-50 h-full w-64 max-w-[80vw] shadow-2xl ${
            isMobileSidebarOpen
              ? 'translate-x-0 transition-transform duration-200'
              : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label={ui.adminLayout.sidebarCollapse}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <AppIcon name="menu" className="h-5 w-5" />
            </button>
            <h1 className="text-balance text-lg font-bold leading-snug text-slate-900">
              {segmentThaiText(activeTitle)}
            </h1>
          </div>

          <div ref={notiRef} className="relative">
            <button
              type="button"
              onClick={() => setNotiOpen((prev) => !prev)}
              aria-label={ui.adminLayout.notificationsTitle}
              aria-expanded={notiOpen}
              aria-haspopup="true"
              className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <AppIcon name="bell" className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notiOpen && (
              <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96 sm:max-w-none">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <span className="text-sm font-semibold text-slate-900">
                    {ui.adminLayout.notificationsTitle}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead(currentUser.id)}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      {ui.common.actions.markAllRead}
                    </button>
                  )}
                </div>
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
                  {userNotifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      {ui.adminLayout.noNotifications}
                    </p>
                  ) : (
                    userNotifications.slice(0, 10).map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start gap-2 px-4 py-3 hover:bg-slate-50 ${
                          n.isRead ? 'bg-white' : 'bg-blue-50/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markNotificationRead(n.id);
                            setNotiOpen(false);
                            navigate(`/admin/complaints/${n.complaintId}`);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                              {!n.isRead && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-blue-700" />
                              )}
                              <span>{n.title}</span>
                            </span>
                            <span className="text-[11px] text-slate-600">
                              {formatThaiDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-snug text-slate-700">
                            {segmentThaiText(n.message)}
                          </p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              n.isRead
                                ? markNotificationUnread(n.id)
                                : markNotificationRead(n.id)
                            }
                            aria-label={
                              n.isRead ? ui.common.actions.markUnread : ui.common.actions.markRead
                            }
                            title={
                              n.isRead ? ui.common.actions.markUnread : ui.common.actions.markRead
                            }
                            className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                          >
                            <AppIcon
                              name={n.isRead ? 'alertCircle' : 'check'}
                              className="h-3.5 w-3.5"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => dismissNotification(n.id)}
                            aria-label={ui.common.actions.dismissNotification}
                            title={ui.common.actions.dismissNotification}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50"
                          >
                            <AppIcon name="x" className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNotiOpen(false);
                      navigate(ROUTES.ADMIN.NOTIFICATIONS);
                    }}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    {ui.common.actions.viewAllNotifications}
                  </button>
                  {userNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => clearAllNotifications(currentUser.id)}
                      className="text-xs font-medium text-rose-600 hover:underline"
                    >
                      {ui.common.actions.clearAllNotifications}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main id="admin-main-content" ref={mainRef} className="flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
