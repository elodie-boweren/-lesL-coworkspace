import styles from './Logo.module.css';

export default function Logo({ size = 'md' }) {
  return (
    <span className={`${styles.logo} ${styles[size]}`}>
      CoWork<span className={styles.light}>Space</span>
    </span>
  );
}
