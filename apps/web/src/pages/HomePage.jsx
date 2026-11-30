import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../lib/apiClient.js';
import styles from './HomePage.module.css';

const STATUS_LABELS = {
  pending: 'vérification…',
  success: 'en ligne',
  error: 'hors ligne',
};

export default function HomePage() {
  const { status } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiGet('/health'),
  });

  return (
    <section>
      <h1>Bienvenue sur CoWork&apos;Space</h1>
      <p>Réservez un poste ou une salle de réunion en quelques clics.</p>
      <p className={styles.status} data-status={status}>
        API : {STATUS_LABELS[status]}
      </p>
    </section>
  );
}
