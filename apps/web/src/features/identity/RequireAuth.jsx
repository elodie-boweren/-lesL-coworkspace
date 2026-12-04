import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './authContext.js';

/**
 * Route guard. Without a session → login page (remembering where the user wanted to go).
 * With `role` → members without that role are sent back to the floor plan.
 */
export default function RequireAuth({ role }) {
  const { member } = useAuth();
  const location = useLocation();

  if (!member) {
    return <Navigate to="/connexion" replace state={{ from: location }} />;
  }
  if (role && member.role !== role) {
    return <Navigate to="/plan" replace />;
  }
  return <Outlet />;
}
