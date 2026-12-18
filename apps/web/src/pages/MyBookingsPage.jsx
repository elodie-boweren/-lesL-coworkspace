import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import Button from '../components/ui/Button.jsx';
import { cancelBooking, listMyBookings } from '../features/booking/bookingApi.js';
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

/** Half-open [start, end): same semantics as booking availability. */
export function isBookingOngoing(booking, now = new Date()) {
  if (booking.status !== 'CONFIRMED') return false;
  const start = new Date(booking.startsAt).getTime();
  const end = new Date(booking.endsAt).getTime();
  const t = now.getTime();
  return start <= t && t < end;
}

function sortBookings(bookings, now) {
  return [...bookings].sort((a, b) => {
    const aOngoing = isBookingOngoing(a, now) ? 0 : 1;
    const bOngoing = isBookingOngoing(b, now) ? 0 : 1;
    if (aOngoing !== bOngoing) return aOngoing - bOngoing;
    return new Date(a.startsAt) - new Date(b.startsAt);
  });
}

export default function MyBookingsPage() {
  const queryClient = useQueryClient();
  const bookingsQuery = useQuery({
    queryKey: ['my-bookings'],
    queryFn: listMyBookings,
    refetchInterval: 60_000,
  });

  const cancelMutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
    },
  });

  const sortedBookings = useMemo(() => {
    if (!bookingsQuery.data) return [];
    return sortBookings(bookingsQuery.data, new Date());
  }, [bookingsQuery.data]);

  const handleCancel = (bookingId) => {
    cancelMutation.mutate(bookingId);
  };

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

      {cancelMutation.isError && (
        <p role="alert" className={styles.alert}>
          {bookErrorMessage(cancelMutation.error)}
        </p>
      )}

      {bookingsQuery.isPending && <p className={styles.muted}>Chargement des réservations…</p>}

      {bookingsQuery.isSuccess && bookingsQuery.data.length === 0 && (
        <p className={styles.muted}>Aucune réservation pour le moment.</p>
      )}

      {bookingsQuery.isSuccess && sortedBookings.length > 0 && (
        <ul className={styles.list}>
          {sortedBookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';
            const ongoing = isBookingOngoing(booking);
            const isCancelling =
              cancelMutation.isPending && cancelMutation.variables === booking.id;

            return (
              <li
                key={booking.id}
                className={`${styles.card} ${ongoing ? styles.cardOngoing : ''}`}
                aria-current={ongoing ? 'true' : undefined}
              >
                <div className={styles.cardBody}>
                  {ongoing && (
                    <p className={styles.liveBadge}>
                      <span className={styles.liveDot} aria-hidden="true" />
                      En cours
                    </p>
                  )}
                  <h2 className={styles.spaceName}>{booking.spaceName ?? booking.spaceId}</h2>
                  <p className={styles.meta}>{formatSlot(booking.startsAt, booking.endsAt)}</p>
                  <p className={styles.status}>
                    {ongoing ? 'En cours maintenant' : statusLabel(booking.status)}
                  </p>
                </div>
                {isConfirmed && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={cancelMutation.isPending}
                    onClick={() => handleCancel(booking.id)}
                  >
                    {isCancelling ? 'Annulation…' : 'Annuler'}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
