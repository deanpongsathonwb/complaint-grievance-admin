import { createElement, lazy, type ComponentType } from 'react';
import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AdminLayout } from '../components/layout/AdminLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { PublicOnlyRoute } from './guards/PublicOnlyRoute';

function lazyPage(loader: () => Promise<{ default: ComponentType }>) {
  const LazyComponent = lazy(loader);
  return createElement(LazyComponent);
}

const publicRoutes: RouteObject[] = [
  {
    element: createElement(PublicLayout),
    children: [
      {
        path: ROUTES.PUBLIC.HOME,
        element: lazyPage(() => import('../pages/public/HomePage')),
      },
      {
        path: ROUTES.PUBLIC.ABOUT,
        element: lazyPage(() => import('../pages/public/AboutPage')),
      },
      {
        path: ROUTES.PUBLIC.SUBMIT,
        element: lazyPage(() => import('../pages/public/SubmitComplaintPage')),
      },
      {
        path: ROUTES.PUBLIC.CONFIRMATION,
        element: lazyPage(() => import('../pages/public/ComplaintConfirmationPage')),
      },
      {
        path: ROUTES.PUBLIC.TRACK,
        element: lazyPage(() => import('../pages/public/TrackComplaintPage')),
      },
      {
        path: ROUTES.PUBLIC.COMPLAINT_DETAIL,
        element: lazyPage(() => import('../pages/public/PublicComplaintDetailPage')),
      },
      {
        path: ROUTES.PUBLIC.FAQ,
        element: lazyPage(() => import('../pages/public/FaqPage')),
      },
      {
        path: ROUTES.PUBLIC.NEWS,
        element: lazyPage(() => import('../pages/public/NewsPage')),
      },
      {
        path: ROUTES.PUBLIC.CONTACT,
        element: lazyPage(() => import('../pages/public/ContactPage')),
      },
    ],
  },
];

const adminRoutes: RouteObject[] = [
  {
    element: createElement(PublicOnlyRoute),
    children: [
      {
        path: ROUTES.ADMIN.LOGIN,
        element: lazyPage(() => import('../pages/admin/LoginPage')),
      },
    ],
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

const surface = import.meta.env.VITE_APP_SURFACE || 'all';
const useHashRouting =
  import.meta.env.VITE_GAS_MODE === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io'));

export const router = useHashRouting
  ? createHashRouter(activeRoutes)
  : createBrowserRouter(activeRoutes, {
      basename: import.meta.env.BASE_URL,
    });

const activeRoutes: RouteObject[] =
  surface === 'public'
    ? [
        ...publicRoutes,
        {
          path: '*',
          element: createElement(Navigate, { to: ROUTES.PUBLIC.HOME, replace: true }),
        },
      ]
    : surface === 'admin'
      ? [
          ...adminRoutes,
          {
            path: '*',
            element: createElement(Navigate, { to: ROUTES.ADMIN.LOGIN, replace: true }),
          },
        ]
      : [
          ...publicRoutes,
          ...adminRoutes,
          {
            path: '*',
            element: createElement(Navigate, { to: ROUTES.PUBLIC.HOME, replace: true }),
          },
        ];


