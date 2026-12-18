import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import { cancelBooking, listMyBookings } from '../features/booking/bookingApi.js';
import { bookErrorMessage } from '../features/booking/errorMessages.js';
import { formatParisSlot } from '../lib/parisDateTime.js';
import styles from './MyBookingsPage.module.css';

const TAB = {
  UPCOMING: 'upcoming',
  PAST: 'past',
};

/** Matches API BK-07: no cancel/modify less than 1 h before start. */
export const MODIFICATION_DEADLINE_MS = 60 * 60 * 1000;

/** Half-open [start, end): same semantics as booking availability. */
export function isBookingOngoing(booking, now = new Date()) {
  if (booking.status !== 'CONFIRMED') return false;
  const start = new Date(booking.startsAt).getTime();
  const end = new Date(booking.endsAt).getTime();
  const t = now.getTime();
  return start <= t && t < end;
}

export function isBookingUpcoming(booking, now = new Date()) {
  return booking.status === 'CONFIRMED' && new Date(booking.endsAt).getTime() > now.getTime();
}

export function isBookingPast(booking, now = new Date()) {
  if (booking.status === 'CANCELLED') return true;
  return booking.status === 'CONFIRMED' && new Date(booking.endsAt).getTime() <= now.getTime();
}

/** Confirmed booking past the 1 h modification deadline (API rule). */
export function isCancellationLocked(booking, now = new Date()) {
  if (booking.status !== 'CONFIRMED') return false;
  const deadline = new Date(booking.startsAt).getTime() - MODIFICATION_DEADLINE_MS;
  return now.getTime() > deadline;
}

/** Upcoming confirmed slot inside the lock window, not yet started. */
export function isBookingImminent(booking, now = new Date()) {
  return isCancellationLocked(booking, now) && !isBookingOngoing(booking, now) && isBookingUpcoming(booking, now);
}

function statusLabel(booking, now = new Date()) {
  if (booking.status === 'CANCELLED') return 'Annulée';
  if (isBookingOngoing(booking, now)) return 'En cours maintenant';
  if (isBookingPast(booking, now)) return 'Terminée';
  return 'Confirmée';
}

function sortUpcoming(bookings, now) {
  return [...bookings].sort((a, b) => {
    const aOngoing = isBookingOngoing(a, now) ? 0 : 1;
    const bOngoing = isBookingOngoing(b, now) ? 0 : 1;
    if (aOngoing !== bOngoing) return aOngoing - bOngoing;
    return new Date(a.startsAt) - new Date(b.startsAt);
  });
}

function sortPast(bookings) {
  return [...bookings].sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
}

export default function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(TAB.UPCOMING);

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

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const all = bookingsQuery.data ?? [];
    return {
      upcoming: sortUpcoming(all.filter((b) => isBookingUpcoming(b, now)), now),
      past: sortPast(all.filter((b) => isBookingPast(b, now))),
    };
  }, [bookingsQuery.data]);

  const visibleBookings = activeTab === TAB.UPCOMING ? upcoming : past;

  const handleCancel = (bookingId) => {
    cancelMutation.mutate(bookingId);
  };

  return (
    <section className={styles.page} aria-labelledby="my-bookings-title">
      <header className={styles.header}>
        <h1 id="my-bookings-title" className={styles.title}>
          Mes réservations
        </h1>
        <p className={styles.subtitle}>À venir, en cours, et historique.</p>
      </header>

      <div className={styles.tabs} role="tablist" aria-label="Filtrer les réservations">
        <button
          type="button"
          role="tab"
          id="tab-upcoming"
          aria-selected={activeTab === TAB.UPCOMING}
          aria-controls="panel-upcoming"
          className={`${styles.tab} ${activeTab === TAB.UPCOMING ? styles.tabActive : ''}`}
          onClick={() => setActiveTab(TAB.UPCOMING)}
        >
          À venir & en cours
          {bookingsQuery.isSuccess && (
            <span className={styles.tabCount}>{upcoming.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          id="tab-past"
          aria-selected={activeTab === TAB.PAST}
          aria-controls="panel-past"
          className={`${styles.tab} ${activeTab === TAB.PAST ? styles.tabActive : ''}`}
          onClick={() => setActiveTab(TAB.PAST)}
        >
          Passées
          {bookingsQuery.isSuccess && <span className={styles.tabCount}>{past.length}</span>}
        </button>
      </div>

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

      {bookingsQuery.isSuccess && (
        <div
          role="tabpanel"
          id={activeTab === TAB.UPCOMING ? 'panel-upcoming' : 'panel-past'}
          aria-labelledby={activeTab === TAB.UPCOMING ? 'tab-upcoming' : 'tab-past'}
        >
          {visibleBookings.length === 0 ? (
            <p className={styles.muted}>
              {activeTab === TAB.UPCOMING
                ? 'Aucune réservation à venir.'
                : 'Aucune réservation passée.'}
            </p>
          ) : (
            <ul className={styles.list}>
              {visibleBookings.map((booking) => {
                const ongoing = isBookingOngoing(booking);
                const imminent = isBookingImminent(booking);
                const locked = isCancellationLocked(booking);
                const cancelled = booking.status === 'CANCELLED';
                const canCancel =
                  activeTab === TAB.UPCOMING && booking.status === 'CONFIRMED' && !locked;
                const isCancelling =
                  cancelMutation.isPending && cancelMutation.variables === booking.id;

                return (
                  <li
                    key={booking.id}
                    className={[
                      styles.card,
                      ongoing ? styles.cardOngoing : '',
                      imminent ? styles.cardImminent : '',
                      cancelled ? styles.cardCancelled : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={ongoing ? 'true' : undefined}
                  >
                    <div className={styles.cardBody}>
                      {ongoing && (
                        <p className={styles.liveBadge}>
                          <span className={styles.liveDot} aria-hidden="true" />
                          En cours
                        </p>
                      )}
                      {cancelled && (
                        <p className={styles.cancelledBadge}>Annulée</p>
                      )}
                      <h2 className={styles.spaceName}>{booking.spaceName ?? booking.spaceId}</h2>
                      <p className={styles.meta}>
                        {formatParisSlot(booking.startsAt, booking.endsAt)}
                      </p>
                      <p className={styles.status}>{statusLabel(booking)}</p>
                      {imminent && (
                        <p className={styles.lockHint}>Annulation fermée (&lt; 1 h)</p>
                      )}
                      {ongoing && (
                        <p className={styles.lockHint}>Annulation fermée pendant le créneau</p>
                      )}
                    </div>
                    {canCancel && (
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
        </div>
      )}
    </section>
  );
}
