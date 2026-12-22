import { createElement } from 'react';
import { createHashRouter, Navigate } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { adminRoutes } from './admin.routes';
import { publicRoutes } from './public.routes';

export const router = createHashRouter([
  ...publicRoutes,
  ...adminRoutes,
  {
    path: '*',
    element: createElement(Navigate, { to: ROUTES.PUBLIC.HOME, replace: true }),
  },
]);
