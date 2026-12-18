import { Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import { ROLES } from '../features/identity/authContext.js';
import RequireAuth from '../features/identity/RequireAuth.jsx';
import AdminPage from '../pages/AdminPage.jsx';
import CalendarPage from '../pages/CalendarPage.jsx';
import FloorPlanPage from '../pages/FloorPlanPage.jsx';
import ForgotPasswordPage from '../pages/ForgotPasswordPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import MyBookingsPage from '../pages/MyBookingsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import ResetPasswordPage from '../pages/ResetPasswordPage.jsx';
import VerifyEmailPage from '../pages/VerifyEmailPage.jsx';

// Route definitions, shared by the browser router and the tests.
export const routes = [
  // Public screens (redirect to /plan when already logged in, except email token landings)
  {
    element: <AuthLayout />,
    children: [
      { path: '/connexion', element: <LoginPage /> },
      { path: '/inscription', element: <RegisterPage /> },
      { path: '/mot-de-passe-oublie', element: <ForgotPasswordPage /> },
      // Link sent by email; the path is set by the API (WEB_APP_URL + /reinitialiser-mot-de-passe)
      { path: '/reinitialiser-mot-de-passe', element: <ResetPasswordPage /> },
      // Link sent by email; the path is set by the API (WEB_APP_URL + /verify-email)
      { path: '/verify-email', element: <VerifyEmailPage /> },
    ],
  },
  // Logged-in area — keep the splat out of this tree so unknown public URLs
  // are not swallowed by RequireAuth → /connexion.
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
          { path: '/profil', element: <ProfilePage /> },
          {
            element: <RequireAuth role={ROLES.ADMIN} />,
            children: [{ path: '/admin', element: <AdminPage /> }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
