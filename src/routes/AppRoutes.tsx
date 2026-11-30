import { createHashRouter, Navigate } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { ROUTES } from '../constants';
import { AdminOverviewPage } from '../pages/admin/AdminOverviewPage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';
import { AdminStudentsPage } from '../pages/admin/AdminStudentsPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { StudentEvidenceStatusPage } from '../pages/student/StudentEvidenceStatusPage';
import { StudentSubmitEvidencePage } from '../pages/student/StudentSubmitEvidencePage';
import { StudentSummaryPage } from '../pages/student/StudentSummaryPage';
import { TeacherAttendancePage } from '../pages/teacher/TeacherAttendancePage';
import { TeacherEvidencePage } from '../pages/teacher/TeacherEvidencePage';
import { TeacherHistoryPage } from '../pages/teacher/TeacherHistoryPage';
import { PublicOnlyRoute, RoleGuard } from './guards/RouteGuards';

export const appRouter = createHashRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: ROUTES.ROOT, element: <Navigate to={ROUTES.LOGIN} replace /> },
      { path: ROUTES.LOGIN, element: <LoginPage /> },
    ],
  },
  {
    element: <RoleGuard allowedRole="teacher" />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.TEACHER_ATTENDANCE, element: <TeacherAttendancePage /> },
          { path: ROUTES.TEACHER_HISTORY, element: <TeacherHistoryPage /> },
          { path: ROUTES.TEACHER_EVIDENCE, element: <TeacherEvidencePage /> },
        ],
      },
    ],
  },
  {
    element: <RoleGuard allowedRole="student" />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.STUDENT_SUMMARY, element: <StudentSummaryPage /> },
          {
            path: ROUTES.STUDENT_SUBMIT_EVIDENCE,
            element: <StudentSubmitEvidencePage />,
          },
          {
            path: ROUTES.STUDENT_EVIDENCE_STATUS,
            element: <StudentEvidenceStatusPage />,
          },
        ],
      },
    ],
  },
  {
    element: <RoleGuard allowedRole="admin" />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.ADMIN_OVERVIEW, element: <AdminOverviewPage /> },
          { path: ROUTES.ADMIN_STUDENTS, element: <AdminStudentsPage /> },
          { path: ROUTES.ADMIN_SETTINGS, element: <AdminSettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
