import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/identity/authContext.js';
import styles from './UserMenu.module.css';

function initialsOf(member) {
  const fromName = [member.firstName, member.lastName]
    .filter(Boolean)
    .map((part) => part.trim()[0])
    .join('');
  return (fromName || member.email[0]).toUpperCase();
}

/** Avatar with the member's initials, opening a small account menu. */
export default function UserMenu() {
  const { member, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate('/connexion', { replace: true });
  };

  const fullName = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email;

  return (
    <details className={styles.menu}>
      <summary className={styles.avatar} aria-label={`Compte de ${fullName}`}>
        {member.photoUrl ? (
          <img className={styles.avatarPhoto} src={member.photoUrl} alt="" />
        ) : (
          initialsOf(member)
        )}
      </summary>
      <div className={styles.panel}>
        <p className={styles.name}>{fullName}</p>
        <p className={styles.email}>{member.email}</p>
        <Link to="/profil" className={styles.profileLink}>
          Mon profil
        </Link>
        <button type="button" className={styles.signOut} onClick={handleSignOut}>
          Se déconnecter
        </button>
      </div>
    </details>
  );
}
