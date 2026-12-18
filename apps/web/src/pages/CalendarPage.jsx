import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import BookSpaceForm, {
  RECURRENCE,
  buildBookRequest,
  emptyBookFormValues,
} from '../features/booking/BookSpaceForm.jsx';
import {
  createBooking,
  createRecurringBooking,
  listWeeklyAvailability,
} from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import { listMemberDirectory } from '../features/identity/identityApi.js';
import {
  addDaysIso,
  formatParisDayHeader,
  formatParisTime,
  formatParisWeekLabel,
  isoDateToFr,
  isoInstantToFrDate,
  isoInstantToParisTime,
  startOfParisWeek,
} from '../lib/parisDateTime.js';
import styles from './CalendarPage.module.css';

const OPEN_HOUR = 9;
const CLOSE_HOUR = 19;
const DAY_MINUTES = (CLOSE_HOUR - OPEN_HOUR) * 60;
const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);

function spaceEquipmentLabels(space) {
  return (space.equipment ?? []).map((item) => item.label);
}

function parisIsoDayFromInstant(value) {
  const fr = isoInstantToFrDate(value);
  const [day, month, year] = fr.split('/');
  return `${year}-${month}-${day}`;
}

function minutesFromOpen(isoInstant) {
  const [hour, minute] = isoInstantToParisTime(isoInstant).split(':').map(Number);
  return hour * 60 + minute - OPEN_HOUR * 60;
}

function clampMinutes(value) {
  return Math.min(DAY_MINUTES, Math.max(0, value));
}

function snapMinutes(value) {
  return Math.round(clampMinutes(value) / 15) * 15;
}

function minutesToTime(total) {
  const clamped = clampMinutes(total);
  const hour = OPEN_HOUR + Math.floor(clamped / 60);
  const minute = clamped % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function selectionStyle(startMin, endMin) {
  const top = (Math.min(startMin, endMin) / DAY_MINUTES) * 100;
  const height = (Math.abs(endMin - startMin) / DAY_MINUTES) * 100;
  return { top: `${top}%`, height: `${Math.max(height, 1.5)}%` };
}

function slotStyle(slot) {
  const start = clampMinutes(minutesFromOpen(slot.startsAt));
  const end = clampMinutes(minutesFromOpen(slot.endsAt));
  return selectionStyle(start, Math.max(end, start + 15));
}

function spaceMetaLine(space) {
  const equipment = spaceEquipmentLabels(space);
  const parts = [
    space.name,
    space.capacity ? `${space.capacity} place${space.capacity > 1 ? 's' : ''}` : null,
    equipment.length > 0 ? equipment.join(', ') : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

function successMessageFromResult(result) {
  if (result?.created) {
    const count = result.created.length;
    if (count === 0) return 'Aucun créneau n’a pu être réservé.';
    if (count === 1) return '1 réservation créée.';
    return `${count} réservations créées.`;
  }
  return 'Réservation confirmée.';
}

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSpaceId = searchParams.get('espace');
  const [weekStart, setWeekStart] = useState(() => startOfParisWeek());
  const [pickedSpaceId, setPickedSpaceId] = useState('');
  const [selection, setSelection] = useState(null);
  const [drag, setDrag] = useState(null);
  const [values, setValues] = useState(() => emptyBookFormValues());
  const [formError, setFormError] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  const spacesQuery = useQuery({
    queryKey: ['spaces', 'calendar'],
    queryFn: () => listSpaces(),
  });

  const spaces = useMemo(() => spacesQuery.data ?? [], [spacesQuery.data]);
  const spaceId =
    (requestedSpaceId && spaces.some((space) => space.id === requestedSpaceId)
      ? requestedSpaceId
      : pickedSpaceId) ||
    spaces[0]?.id ||
    '';
  const selectedSpace = spaces.find((space) => space.id === spaceId) ?? null;

  const weekDays = useMemo(
    () => Array.from({ length: 6 }, (_, i) => addDaysIso(weekStart, i)),
    [weekStart],
  );

  const availabilityQuery = useQuery({
    queryKey: ['availability-week', spaceId, weekStart],
    queryFn: () => listWeeklyAvailability({ spaceId, weekStart }),
    enabled: Boolean(spaceId),
  });

  const showFormInvitees = selectedSpace?.spaceType === 'MEETING_ROOM';
  const directoryQuery = useQuery({
    queryKey: ['member-directory'],
    queryFn: listMemberDirectory,
    enabled: Boolean(showFormInvitees),
  });

  const slots = availabilityQuery.data?.slots ?? [];

  const invalidateBookingQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['availability-week'] });
    queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
    queryClient.invalidateQueries({ queryKey: ['occupancy'] });
  };

  const bookMutation = useMutation({
    mutationFn: async (request) => {
      if (request.kind === 'recurring') {
        return createRecurringBooking(request.payload);
      }
      return createBooking(request.payload);
    },
    onSuccess: (result) => {
      setLastResult(result);
      invalidateBookingQueries();
    },
  });

  const applySelectionToForm = (next) => {
    setSelection(next);
    setLastResult(null);
    if (!next) {
      setValues(emptyBookFormValues());
      return;
    }
    const startMin = Math.min(next.startMin, next.endMin);
    const endMin = Math.max(next.startMin, next.endMin);
    setValues((current) => ({
      ...emptyBookFormValues(),
      date: isoDateToFr(next.dayIso),
      start: minutesToTime(startMin),
      end: minutesToTime(endMin),
      recurrence: current.recurrence ?? RECURRENCE.NONE,
      untilDate: current.untilDate,
      visibility: current.visibility,
    }));
    setFormError(null);
    bookMutation.reset();
  };

  const minutesFromPointer = (event, columnEl) => {
    const rect = columnEl.getBoundingClientRect();
    const height = rect.height > 0 ? rect.height : 1;
    const clientY = Number.isFinite(event.clientY) ? event.clientY : rect.top;
    const ratio = (clientY - rect.top) / height;
    return snapMinutes(ratio * DAY_MINUTES);
  };

  const selectAtPointer = (dayIso, event) => {
    if (!spaceId || bookMutation.isPending) return;
    const column = event.currentTarget;
    const startMin = Math.min(minutesFromPointer(event, column), DAY_MINUTES - 15);
    const next = { dayIso, startMin, endMin: Math.min(startMin + 60, DAY_MINUTES) };
    setDrag(next);
    applySelectionToForm(next);
  };

  const handleMouseDown = (dayIso, event) => {
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    selectAtPointer(dayIso, event);
  };

  const handleMouseMove = (event) => {
    if (!drag) return;
    const endMin = Math.max(minutesFromPointer(event, event.currentTarget), drag.startMin + 15);
    const next = {
      dayIso: drag.dayIso,
      startMin: drag.startMin,
      endMin: Math.min(endMin, DAY_MINUTES),
    };
    setDrag(next);
    applySelectionToForm(next);
  };

  const handleMouseUp = () => {
    if (!drag) return;
    setDrag(null);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFormError(null);
    setLastResult(null);
    if (bookMutation.isSuccess || bookMutation.isError) bookMutation.reset();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedSpace || bookMutation.isSuccess) return;
    const request = buildBookRequest({ spaceId: selectedSpace.id, values });
    if (request.error) {
      setFormError(request.error);
      return;
    }
    setFormError(null);
    bookMutation.mutate(request);
  };

  const startAnother = () => {
    applySelectionToForm(null);
    bookMutation.reset();
    setFormError(null);
    setLastResult(null);
  };

  const liveSelection = drag ?? selection;
  const showForm = Boolean(selection || bookMutation.isSuccess);

  return (
    <section className={styles.page} aria-labelledby="calendar-title">
      <div className={styles.main}>
        <header className={styles.header}>
          <h1 id="calendar-title" className={styles.title}>
            {formatParisWeekLabel(weekStart)}
          </h1>
          <div className={styles.controls}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setWeekStart((current) => addDaysIso(current, -7))}
            >
              précédente
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setWeekStart(startOfParisWeek())}
            >
              aujourd’hui
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setWeekStart((current) => addDaysIso(current, 7))}
            >
              suivante
            </Button>
            <label className="sr-only" htmlFor="calendar-space">
              Espace
            </label>
            <select
              id="calendar-space"
              className={styles.spaceSelect}
              value={spaceId}
              onChange={(event) => {
                const nextId = event.target.value;
                setPickedSpaceId(nextId);
                setSearchParams(nextId ? { espace: nextId } : {}, { replace: true });
                startAnother();
              }}
              disabled={spacesQuery.isPending || spaces.length === 0}
            >
              {spaces.length === 0 ? (
                <option value="">Aucun espace</option>
              ) : (
                spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </header>

        <ul className={styles.legend} aria-label="Légende">
          <li>
            <span className={styles.swatch} aria-hidden="true" /> disponible
          </li>
          <li>
            <span className={`${styles.swatch} ${styles.swatchBusy}`} aria-hidden="true" /> réservé
          </li>
          <li>
            <span className={`${styles.swatch} ${styles.swatchMine}`} aria-hidden="true" /> ma
            réservation
          </li>
          <li>
            <span className={`${styles.swatch} ${styles.swatchSelected}`} aria-hidden="true" />{' '}
            créneau choisi
          </li>
        </ul>

        {spacesQuery.isError && (
          <p role="alert" className={styles.alert}>
            {catalogErrorMessage(spacesQuery.error)}
          </p>
        )}
        {availabilityQuery.isError && (
          <p role="alert" className={styles.alert}>
            {bookErrorMessage(availabilityQuery.error)}
          </p>
        )}
        {availabilityQuery.isPending && spaceId && (
          <p className={styles.muted}>Chargement des disponibilités…</p>
        )}

        <div className={styles.gridWrap}>
          <div className={styles.grid} role="grid" aria-label="Disponibilités de la semaine">
            <div className={styles.timeCol}>
              <div className={styles.corner} />
              <div className={styles.hourStack}>
                {HOURS.map((hour) => (
                  <div key={hour} className={styles.hourLabel}>
                    {String(hour).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
            </div>

            {weekDays.map((dayIso) => (
              <div key={dayIso} className={styles.dayCol}>
                <div className={styles.dayHead}>{formatParisDayHeader(dayIso)}</div>
                <div
                  className={styles.dayColumn}
                  data-testid={`day-column-${dayIso}`}
                  onMouseDown={(event) => handleMouseDown(dayIso, event)}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                >
                  {slots
                    .filter((slot) => parisIsoDayFromInstant(slot.startsAt) === dayIso)
                    .map((slot) => (
                      <div
                        key={`${slot.kind}-${slot.startsAt}-${slot.endsAt}`}
                        className={`${styles.slot} ${
                          slot.kind === 'MINE' ? styles.slotMine : styles.slotBusy
                        }`}
                        style={slotStyle(slot)}
                      >
                        {slot.kind === 'MINE' ? 'ma réservation' : 'réservé'}
                        <br />
                        {formatParisTime(slot.startsAt)}–{formatParisTime(slot.endsAt)}
                      </div>
                    ))}
                  {liveSelection?.dayIso === dayIso && (
                    <div
                      className={`${styles.slot} ${styles.slotSelected}`}
                      style={selectionStyle(liveSelection.startMin, liveSelection.endMin)}
                    >
                      nouveau créneau
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className={styles.detail} aria-label="Réserver">
        <h2 className={styles.detailTitle}>Réserver</h2>
        {!selectedSpace ? (
          <p className={styles.detailEmpty}>Choisissez un espace pour voir le calendrier.</p>
        ) : !showForm ? (
          <>
            <p className={styles.detailMeta}>{spaceMetaLine(selectedSpace)}</p>
            <p className={styles.detailEmpty}>
              Cliquez-glissez sur un créneau libre pour réserver.
            </p>
          </>
        ) : (
          <>
            <p className={styles.detailMeta}>{spaceMetaLine(selectedSpace)}</p>
            <BookSpaceForm
              ariaLabel={`Réserver ${selectedSpace.name}`}
              values={values}
              onChange={handleChange}
              onSubmit={handleSubmit}
              isPending={bookMutation.isPending}
              isSuccess={bookMutation.isSuccess}
              errorMessage={
                formError ?? (bookMutation.isError ? bookErrorMessage(bookMutation.error) : null)
              }
              successMessage={successMessageFromResult(lastResult)}
              conflicts={lastResult?.conflicts ?? []}
              onStartAnother={startAnother}
              showInvitees={selectedSpace.spaceType === 'MEETING_ROOM'}
              inviteCandidates={Array.isArray(directoryQuery.data) ? directoryQuery.data : []}
            />
          </>
        )}
      </aside>
    </section>
  );
}
