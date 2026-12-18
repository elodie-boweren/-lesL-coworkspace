import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../features/identity/authContext.js';
import GlobalSearch from '../../features/search/GlobalSearch.jsx';
import Logo from '../ui/Logo.jsx';
import UserMenu from './UserMenu.jsx';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: '/plan', label: 'Plan' },
  { to: '/calendrier', label: 'Calendrier' },
  { to: '/mes-reservations', label: 'Mes réservations' },
  { to: '/admin', label: 'Administration', adminOnly: true },
];

/** Layout of the logged-in area: top navigation bar + page content. */
export default function AppLayout() {
  const { isAdmin } = useAuth();
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <Link to="/plan" className={styles.brand} aria-label="CoWorkSpace — accueil">
          <Logo />
        </Link>

        <nav className={styles.nav} aria-label="Navigation principale">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <GlobalSearch />

        <UserMenu />
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
