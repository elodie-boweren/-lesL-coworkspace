import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/identity/authContext.js';
import styles from './AuthLayout.module.css';

/** Layout of the log-in / registration screens: a card centered on a blank page. */
export default function AuthLayout() {
  const { member } = useAuth();
  const location = useLocation();

  // Logged in (just now or already): go to the page the visitor asked for, else the floor plan.
  if (member) {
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
