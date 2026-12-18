import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/identity/authContext.js';
import styles from './AuthLayout.module.css';

/** Email landing pages must stay reachable even with an existing session. */
const TOKEN_LANDING_PATHS = new Set(['/verify-email', '/reinitialiser-mot-de-passe']);

/** Layout of the log-in / registration screens: a card centered on a blank page. */
export default function AuthLayout() {
  const { member } = useAuth();
  const location = useLocation();

  // Logged in (just now or already): go to the page the visitor asked for, else the floor plan.
  // Keep token links usable (password reset / email verify) without bouncing to /plan.
  if (member && !TOKEN_LANDING_PATHS.has(location.pathname)) {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search ?? ''}` : '/plan';
    return <Navigate to={target} replace />;
  }

  return (
    <main className={styles.page}>
      <Outlet />
    </main>
  );
}
