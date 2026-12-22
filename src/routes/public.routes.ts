import { createElement, lazy, type ComponentType } from 'react';
import { createHashRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { PublicLayout } from '../components/layout/PublicLayout';

function lazyPage(loader: () => Promise<{ default: ComponentType }>) {
  const LazyComponent = lazy(loader);
  return createElement(LazyComponent);
}

export const publicRoutes: RouteObject[] = [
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

export function createPublicRouter() {
  return createHashRouter([
    ...publicRoutes,
    {
      path: '*',
      element: createElement(Navigate, { to: ROUTES.PUBLIC.HOME, replace: true }),
    },
  ]);
}
