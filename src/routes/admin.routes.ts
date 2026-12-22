import { createElement, lazy, type ComponentType } from 'react';
import { createHashRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { PublicOnlyRoute } from './guards/PublicOnlyRoute';

function lazyPage(loader: () => Promise<{ default: ComponentType }>) {
  const LazyComponent = lazy(loader);
  return createElement(LazyComponent);
}

export const adminRoutes: RouteObject[] = [
  {
    path: ROUTES.ADMIN.SETUP,
    element: lazyPage(() => import('../pages/admin/AccountSetupPage')),
  },
  {
    path: ROUTES.ADMIN.AUTH_TOKEN,
    element: lazyPage(() => import('../pages/admin/AuthTokenPage')),
  },
  {
    path: ROUTES.ADMIN.LOGIN,
    element: createElement(
      PublicOnlyRoute,
      null,
      lazyPage(() => import('../pages/admin/LoginPage'))
    ),
  },
  {
    element: createElement(ProtectedRoute),
    children: [
      {
        element: createElement(AdminLayout),
        children: [
          {
            path: ROUTES.ADMIN.DASHBOARD,
            element: lazyPage(() => import('../pages/admin/DashboardPage')),
          },
          {
            path: ROUTES.ADMIN.COMPLAINT_DETAIL,
            element: lazyPage(() => import('../pages/admin/AdminComplaintDetailPage')),
          },
          {
            path: ROUTES.ADMIN.NOTIFICATIONS,
            element: lazyPage(() => import('../pages/admin/NotificationsPage')),
          },
          {
            element: createElement(ProtectedRoute, {
              allowedRoles: ['complaint_officer', 'admin'],
            }),
            children: [
              {
                path: ROUTES.ADMIN.COMPLAINTS,
                element: lazyPage(() => import('../pages/admin/ComplaintListPage')),
              },
              {
                path: ROUTES.ADMIN.REPORTS,
                element: lazyPage(() => import('../pages/admin/ReportsPage')),
              },
            ],
          },
          {
            element: createElement(ProtectedRoute, {
              allowedRoles: ['complaint_officer'],
            }),
            children: [
              {
                path: ROUTES.ADMIN.ASSIGNMENTS,
                element: lazyPage(() => import('../pages/admin/AssignmentPage')),
              },
            ],
          },
          {
            element: createElement(ProtectedRoute, {
              allowedRoles: ['assigned_officer'],
            }),
            children: [
              {
                path: ROUTES.ADMIN.MY_TASKS,
                element: lazyPage(() => import('../pages/admin/MyTasksPage')),
              },
              {
                path: ROUTES.ADMIN.PROGRESS,
                element: lazyPage(() => import('../pages/admin/ProgressUpdatePage')),
              },
            ],
          },
          {
            element: createElement(ProtectedRoute, {
              allowedRoles: ['admin'],
            }),
            children: [
              {
                path: ROUTES.ADMIN.DEPARTMENTS,
                element: lazyPage(() => import('../pages/admin/DepartmentManagementPage')),
              },
              {
                path: ROUTES.ADMIN.OFFICERS,
                element: lazyPage(() => import('../pages/admin/OfficerManagementPage')),
              },
              {
                path: ROUTES.ADMIN.CATEGORIES,
                element: lazyPage(() => import('../pages/admin/CategoryManagementPage')),
              },
              {
                path: ROUTES.ADMIN.USERS,
                element: lazyPage(() => import('../pages/admin/UserManagementPage')),
              },
              {
                path: ROUTES.ADMIN.AUDIT_LOGS,
                element: lazyPage(() => import('../pages/admin/AuditLogPage')),
              },
              {
                path: ROUTES.ADMIN.SETTINGS,
                element: lazyPage(() => import('../pages/admin/SettingsPage')),
              },
            ],
          },
        ],
      },
    ],
  },
];

export function createAdminRouter() {
  return createHashRouter([
    ...adminRoutes,
    {
      path: '*',
      element: createElement(Navigate, { to: ROUTES.ADMIN.DASHBOARD, replace: true }),
    },
  ]);
}
