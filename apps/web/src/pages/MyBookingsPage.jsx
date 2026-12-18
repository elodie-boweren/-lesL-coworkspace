import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import PickerTextField from '../components/ui/PickerTextField.jsx';
import {
  cancelBooking,
  listMyBookings,
  rescheduleBooking,
} from '../features/booking/bookingApi.js';
import { bookErrorMessage } from '../features/booking/errorMessages.js';
import {
  formatParisSlot,
  isoInstantToFrDate,
  isoInstantToParisTime,
  toIsoDateTime,
} from '../lib/parisDateTime.js';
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
export function isModificationLocked(booking, now = new Date()) {
  if (booking.status !== 'CONFIRMED') return false;
  const deadline = new Date(booking.startsAt).getTime() - MODIFICATION_DEADLINE_MS;
  return now.getTime() > deadline;
}

/** @deprecated Prefer isModificationLocked — same BK-07 rule. */
export const isCancellationLocked = isModificationLocked;

/** Upcoming confirmed slot inside the lock window, not yet started. */
export function isBookingImminent(booking, now = new Date()) {
  return (
    isModificationLocked(booking, now) &&
    !isBookingOngoing(booking, now) &&
    isBookingUpcoming(booking, now)
  );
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

function bookingToFormValues(booking) {
  return {
    date: isoInstantToFrDate(booking.startsAt),
    start: isoInstantToParisTime(booking.startsAt),
    end: isoInstantToParisTime(booking.endsAt),
  };
}

export default function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const highlightedBookingId = searchParams.get('reservation');
  const [tabChoice, setTabChoice] = useState({ forId: null, tab: TAB.UPCOMING });
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({ date: '', start: '', end: '' });
  const [editFormError, setEditFormError] = useState(null);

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

  const rescheduleMutation = useMutation({
    mutationFn: rescheduleBooking,
    onSuccess: () => {
      setEditingId(null);
      setEditFormError(null);
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
    },
  });

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const all = bookingsQuery.data ?? [];
    return {
      upcoming: sortUpcoming(
        all.filter((b) => isBookingUpcoming(b, now)),
        now,
      ),
      past: sortPast(all.filter((b) => isBookingPast(b, now))),
    };
  }, [bookingsQuery.data]);

  const highlightedBooking = (bookingsQuery.data ?? []).find(
    (item) => item.id === highlightedBookingId,
  );
  const tabFromSearch = highlightedBooking
    ? isBookingPast(highlightedBooking)
      ? TAB.PAST
      : TAB.UPCOMING
    : TAB.UPCOMING;
  const activeTab = tabChoice.forId === highlightedBookingId ? tabChoice.tab : tabFromSearch;
  const visibleBookings = activeTab === TAB.UPCOMING ? upcoming : past;

  useEffect(() => {
    if (!highlightedBookingId) return undefined;
    const node = document.getElementById(`booking-${highlightedBookingId}`);
    node?.scrollIntoView?.({ block: 'nearest' });
    return undefined;
  }, [highlightedBookingId, activeTab, visibleBookings]);

  const closeEdit = () => {
    setEditingId(null);
    setEditFormError(null);
    rescheduleMutation.reset();
  };

  const openEdit = (booking) => {
    setEditingId(booking.id);
    setEditValues(bookingToFormValues(booking));
    setEditFormError(null);
    cancelMutation.reset();
    rescheduleMutation.reset();
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;
    setEditValues((current) => ({ ...current, [name]: value }));
    setEditFormError(null);
    if (rescheduleMutation.isError) rescheduleMutation.reset();
  };

  const handleReschedule = (event, booking) => {
    event.preventDefault();
    const startsAt = toIsoDateTime(editValues.date, editValues.start);
    const endsAt = toIsoDateTime(editValues.date, editValues.end);
    if (!startsAt || !endsAt) {
      setEditFormError('Indiquez une date (jj/mm/aaaa) et des heures en 24 h (HH:mm).');
      return;
    }
    setEditFormError(null);
    rescheduleMutation.mutate({
      bookingId: booking.id,
      startsAt,
      endsAt,
    });
  };

  const handleCancel = (bookingId) => {
    closeEdit();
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
          onClick={() => {
            setTabChoice({ forId: highlightedBookingId, tab: TAB.UPCOMING });
            closeEdit();
          }}
        >
          À venir & en cours
          {bookingsQuery.isSuccess && <span className={styles.tabCount}>{upcoming.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          id="tab-past"
          aria-selected={activeTab === TAB.PAST}
          aria-controls="panel-past"
          className={`${styles.tab} ${activeTab === TAB.PAST ? styles.tabActive : ''}`}
          onClick={() => {
            setTabChoice({ forId: highlightedBookingId, tab: TAB.PAST });
            closeEdit();
          }}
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
                const locked = isModificationLocked(booking);
                const cancelled = booking.status === 'CANCELLED';
                const canModify =
                  activeTab === TAB.UPCOMING && booking.status === 'CONFIRMED' && !locked;
                const isEditing = editingId === booking.id;
                const isCancelling =
                  cancelMutation.isPending && cancelMutation.variables === booking.id;
                const isSaving =
                  rescheduleMutation.isPending &&
                  rescheduleMutation.variables?.bookingId === booking.id;
                const spaceLabel = booking.spaceName ?? booking.spaceId;

                return (
                  <li
                    key={booking.id}
                    id={`booking-${booking.id}`}
                    className={[
                      styles.card,
                      ongoing ? styles.cardOngoing : '',
                      imminent ? styles.cardImminent : '',
                      cancelled ? styles.cardCancelled : '',
                      highlightedBookingId === booking.id ? styles.cardHighlighted : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={
                      highlightedBookingId === booking.id ? 'true' : ongoing ? 'true' : undefined
                    }
                  >
                    <div className={styles.cardBody}>
                      {ongoing && (
                        <p className={styles.liveBadge}>
                          <span className={styles.liveDot} aria-hidden="true" />
                          En cours
                        </p>
                      )}
                      {cancelled && <p className={styles.cancelledBadge}>Annulée</p>}
                      <h2 className={styles.spaceName}>{spaceLabel}</h2>
                      <p className={styles.meta}>
                        {formatParisSlot(booking.startsAt, booking.endsAt)}
                      </p>
                      <p className={styles.status}>{statusLabel(booking)}</p>
                      {imminent && (
                        <p className={styles.lockHint}>Modification fermée (&lt; 1 h)</p>
                      )}
                      {ongoing && (
                        <p className={styles.lockHint}>Modification fermée pendant le créneau</p>
                      )}

                      {isEditing && (
                        <form
                          className={styles.editForm}
                          aria-label={`Modifier ${spaceLabel}`}
                          onSubmit={(event) => handleReschedule(event, booking)}
                          noValidate
                        >
                          <PickerTextField
                            kind="date"
                            label="Date"
                            name="date"
                            value={editValues.date}
                            onChange={handleEditChange}
                            required
                            disabled={isSaving}
                          />
                          <PickerTextField
                            kind="time"
                            label="Début"
                            name="start"
                            value={editValues.start}
                            onChange={handleEditChange}
                            required
                            disabled={isSaving}
                          />
                          <PickerTextField
                            kind="time"
                            label="Fin"
                            name="end"
                            value={editValues.end}
                            onChange={handleEditChange}
                            required
                            disabled={isSaving}
                          />
                          {(editFormError || rescheduleMutation.isError) && (
                            <p role="alert" className={styles.alert}>
                              {editFormError ?? bookErrorMessage(rescheduleMutation.error)}
                            </p>
                          )}
                          <div className={styles.editActions}>
                            <Button type="submit" disabled={isSaving}>
                              {isSaving ? 'Enregistrement…' : 'Enregistrer'}
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isSaving}
                              onClick={closeEdit}
                            >
                              Fermer
                            </Button>
                          </div>
                        </form>
                      )}
                    </div>

                    {canModify && !isEditing && (
                      <div className={styles.cardActions}>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={cancelMutation.isPending || rescheduleMutation.isPending}
                          onClick={() => openEdit(booking)}
                        >
                          Modifier
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={cancelMutation.isPending || rescheduleMutation.isPending}
                          onClick={() => handleCancel(booking.id)}
                        >
                          {isCancelling ? 'Annulation…' : 'Annuler'}
                        </Button>
                      </div>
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
