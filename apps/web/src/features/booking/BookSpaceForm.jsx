import { useId } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import PickerTextField from '../../components/ui/PickerTextField.jsx';
import {
  frDateToIsoValue,
  isoWeekdayFromIsoDate,
  normalizeTimeInput,
  toIsoDateTime,
  weeklyRecurrenceLabel,
} from '../../lib/parisDateTime.js';
import InviteePicker from './InviteePicker.jsx';
import styles from './BookSpaceForm.module.css';

export const RECURRENCE = Object.freeze({
  NONE: 'NONE',
  WEEKLY: 'WEEKLY',
  DAILY: 'DAILY',
  MONTHLY: 'MONTHLY',
});

export const VISIBILITY = Object.freeze({
  PRIVATE: 'PRIVATE',
  PUBLIC: 'PUBLIC',
});

/**
 * Shared booking form (calendar / floor plan) — date, slot, optional recurrence, visibility.
 */
export default function BookSpaceForm({
  ariaLabel,
  values,
  onChange,
  onSubmit,
  disabled = false,
  isPending = false,
  isSuccess = false,
  errorMessage = null,
  successMessage = null,
  conflicts = [],
  onStartAnother,
  showInvitees = false,
  inviteCandidates = [],
}) {
  const fieldId = useId();
  const startIso = frDateToIsoValue(values.date);
  const weekday = isoWeekdayFromIsoDate(startIso);
  const weeklyLabel = weeklyRecurrenceLabel(weekday);
  const isRecurring = values.recurrence !== RECURRENCE.NONE;
  const canInvite = showInvitees && !isRecurring;

  const toggleInvitee = (memberId) => {
    const current = values.inviteeIds ?? [];
    const next = current.includes(memberId)
      ? current.filter((id) => id !== memberId)
      : [...current, memberId];
    onChange({ target: { name: 'inviteeIds', value: next } });
  };

  return (
    <form className={styles.form} aria-label={ariaLabel} onSubmit={onSubmit} noValidate>
      {isSuccess && (
        <p role="status" className={styles.status}>
          {successMessage ?? 'Réservation confirmée.'}{' '}
          <Link to="/mes-reservations" className={styles.inlineLink}>
            Voir mes réservations
          </Link>
        </p>
      )}

      {isSuccess && conflicts.length > 0 && (
        <p role="status" className={styles.warning}>
          {conflicts.length === 1
            ? `1 créneau en conflit a été ignoré (${conflicts[0].date}).`
            : `${conflicts.length} créneaux en conflit ont été ignorés.`}
        </p>
      )}

      {errorMessage && (
        <p role="alert" className={styles.alert}>
          {errorMessage}
        </p>
      )}

      <PickerTextField
        kind="date"
        label="date"
        name="date"
        value={values.date}
        onChange={onChange}
        required
        disabled={disabled || isSuccess}
      />

      <div className={styles.timeRow}>
        <PickerTextField
          kind="time"
          label="début"
          name="start"
          value={values.start}
          onChange={onChange}
          required
          disabled={disabled || isSuccess}
        />
        <PickerTextField
          kind="time"
          label="fin"
          name="end"
          value={values.end}
          onChange={onChange}
          required
          disabled={disabled || isSuccess}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${fieldId}-recurrence`} className={styles.label}>
          récurrence
        </label>
        <select
          id={`${fieldId}-recurrence`}
          className={styles.select}
          name="recurrence"
          value={values.recurrence}
          onChange={onChange}
          disabled={disabled || isSuccess}
        >
          <option value={RECURRENCE.NONE}>aucune</option>
          <option value={RECURRENCE.WEEKLY}>{weeklyLabel}</option>
          <option value={RECURRENCE.DAILY}>tous les jours</option>
          <option value={RECURRENCE.MONTHLY}>une fois par mois</option>
        </select>
      </div>

      {isRecurring && (
        <PickerTextField
          kind="date"
          label="jusqu'au"
          name="untilDate"
          value={values.untilDate}
          onChange={onChange}
          required
          disabled={disabled || isSuccess}
        />
      )}

      <fieldset className={styles.visibility} disabled={disabled || isSuccess}>
        <legend className={styles.label}>visibilité</legend>
        <label className={styles.radio}>
          <input
            type="radio"
            name="visibility"
            value={VISIBILITY.PRIVATE}
            checked={values.visibility === VISIBILITY.PRIVATE}
            onChange={onChange}
          />
          événement privé
        </label>
        <label className={styles.radio}>
          <input
            type="radio"
            name="visibility"
            value={VISIBILITY.PUBLIC}
            checked={values.visibility === VISIBILITY.PUBLIC}
            onChange={onChange}
          />
          ouvert aux autres membres
        </label>
      </fieldset>

      {canInvite && (
        <InviteePicker
          candidates={inviteCandidates}
          selectedIds={values.inviteeIds ?? []}
          onToggle={toggleInvitee}
          disabled={disabled || isSuccess}
        />
      )}

      {showInvitees && isRecurring && (
        <p className={styles.warning}>
          Les invitations par e-mail sont disponibles pour une réservation unique.
        </p>
      )}

      {isSuccess ? (
        <Button type="button" fullWidth onClick={onStartAnother}>
          Nouvelle réservation
        </Button>
      ) : (
        <Button type="submit" fullWidth disabled={isPending || disabled}>
          {isPending ? 'Réservation…' : 'Confirmer la réservation'}
        </Button>
      )}
    </form>
  );
}

/** Initial empty form values. */
export function emptyBookFormValues() {
  return {
    date: '',
    start: '',
    end: '',
    recurrence: RECURRENCE.NONE,
    untilDate: '',
    visibility: VISIBILITY.PRIVATE,
    inviteeIds: [],
  };
}

/**
 * Builds the API call for a single booking or a recurring series.
 * @returns {{ kind: 'single'|'recurring', payload: object } | { error: string }}
 */
export function buildBookRequest({ spaceId, values }) {
  const start = normalizeTimeInput(values.start);
  const end = normalizeTimeInput(values.end);
  const startDate = frDateToIsoValue(values.date);

  if (!startDate || !start || !end) {
    return { error: 'Indiquez une date (jj/mm/aaaa) et des heures en 24 h (hh:mm).' };
  }

  if (values.recurrence === RECURRENCE.NONE) {
    const startsAt = toIsoDateTime(values.date, values.start);
    const endsAt = toIsoDateTime(values.date, values.end);
    if (!startsAt || !endsAt) {
      return { error: 'Indiquez une date (jj/mm/aaaa) et des heures en 24 h (hh:mm).' };
    }
    const inviteeIds = Array.isArray(values.inviteeIds) ? values.inviteeIds : [];
    return {
      kind: 'single',
      payload: {
        spaceId,
        startsAt,
        endsAt,
        visibility: values.visibility,
        ...(inviteeIds.length > 0 ? { inviteeIds } : {}),
      },
    };
  }

  const endDate = frDateToIsoValue(values.untilDate);
  if (!endDate) {
    return { error: 'Indiquez une date de fin de série (jj/mm/aaaa).' };
  }

  const payload = {
    spaceId,
    frequency: values.recurrence,
    slotStart: start,
    slotEnd: end,
    startDate,
    endDate,
    visibility: values.visibility,
  };

  if (values.recurrence === RECURRENCE.WEEKLY) {
    const weekday = isoWeekdayFromIsoDate(startDate);
    if (!weekday) {
      return { error: 'Indiquez une date valide pour la récurrence hebdomadaire.' };
    }
    payload.weekday = weekday;
  }

  return { kind: 'recurring', payload };
}
