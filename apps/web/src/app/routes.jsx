import { Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import { ROLES } from '../features/identity/authContext.js';
import RequireAuth from '../features/identity/RequireAuth.jsx';
import AdminPage from '../pages/AdminPage.jsx';
import CalendarPage from '../pages/CalendarPage.jsx';
import FloorPlanPage from '../pages/FloorPlanPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import MyBookingsPage from '../pages/MyBookingsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import VerifyEmailPage from '../pages/VerifyEmailPage.jsx';

// Route definitions, shared by the browser router and the tests.
export const routes = [
  // Public screens (redirect to /plan when already logged in)
  {
    element: <AuthLayout />,
    children: [
      { path: '/connexion', element: <LoginPage /> },
      { path: '/inscription', element: <RegisterPage /> },
      // Link sent by email; the path is set by the API (WEB_APP_URL + /verify-email)
      { path: '/verify-email', element: <VerifyEmailPage /> },
    ],
  },
  // Logged-in area
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <Navigate to="/plan" replace /> },
          { path: '/plan', element: <FloorPlanPage /> },
          { path: '/calendrier', element: <CalendarPage /> },
          { path: '/mes-reservations', element: <MyBookingsPage /> },
          {
            element: <RequireAuth role={ROLES.ADMIN} />,
            children: [{ path: '/admin', element: <AdminPage /> }],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
