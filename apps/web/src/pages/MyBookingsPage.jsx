import { useQuery } from '@tanstack/react-query';
import { listMyBookings } from '../features/booking/bookingApi.js';
import { bookErrorMessage } from '../features/booking/errorMessages.js';
import styles from './MyBookingsPage.module.css';

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatSlot(startsAt, endsAt) {
  return `${dateTimeFormatter.format(new Date(startsAt))} → ${dateTimeFormatter.format(new Date(endsAt))}`;
}

function statusLabel(status) {
  if (status === 'CANCELLED') return 'Annulée';
  return 'Confirmée';
}

export default function MyBookingsPage() {
  const bookingsQuery = useQuery({
    queryKey: ['my-bookings'],
    queryFn: listMyBookings,
  });

  return (
    <section className={styles.page} aria-labelledby="my-bookings-title">
      <header className={styles.header}>
        <h1 id="my-bookings-title" className={styles.title}>
          Mes réservations
        </h1>
        <p className={styles.subtitle}>Vos créneaux à venir et passés.</p>
      </header>

      {bookingsQuery.isError && (
        <p role="alert" className={styles.alert}>
          {bookErrorMessage(bookingsQuery.error)}
        </p>
      )}

      {bookingsQuery.isPending && <p className={styles.muted}>Chargement des réservations…</p>}

      {bookingsQuery.isSuccess && bookingsQuery.data.length === 0 && (
        <p className={styles.muted}>Aucune réservation pour le moment.</p>
      )}

      {bookingsQuery.isSuccess && bookingsQuery.data.length > 0 && (
        <ul className={styles.list}>
          {bookingsQuery.data.map((booking) => (
            <li key={booking.id} className={styles.card}>
              <h2 className={styles.spaceName}>{booking.spaceName ?? booking.spaceId}</h2>
              <p className={styles.meta}>{formatSlot(booking.startsAt, booking.endsAt)}</p>
              <p className={styles.status}>{statusLabel(booking.status)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
