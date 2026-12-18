import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import { createBooking, listOccupancy } from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import styles from './FloorPlanPage.module.css';

const TYPE_FILTERS = [
  { id: 'all', label: 'Tous', type: undefined },
  { id: 'desks', label: 'Postes', type: 'DESK' },
  { id: 'rooms', label: 'Salles de réunion', type: 'MEETING_ROOM' },
];

const OCCUPANCY = {
  FREE: 'FREE',
  SOON: 'SOON',
  BUSY: 'BUSY',
};

const OCCUPANCY_STYLE = {
  FREE: styles.statusFree,
  SOON: styles.statusSoon,
  BUSY: styles.statusBusy,
};

const OCCUPANCY_LABEL = {
  FREE: 'Libre',
  SOON: 'Réservé bientôt',
  BUSY: 'Occupé',
};

function deskShortLabel(name) {
  const match = String(name).match(/Poste\s+(\d+)/i);
  return match ? `P${Number(match[1])}` : name;
}

function spaceEquipmentLabels(space) {
  return (space.equipment ?? []).map((item) => item.label);
}

/** Parses a French calendar date `jj/mm/aaaa` (also accepts `-` separators). */
function parseFrDate(date) {
  const match = /^(\d{2})[/.-](\d{2})[/.-](\d{4})$/.exec(String(date ?? '').trim());
  if (!match) return null;
  const [, day, month, year] = match;
  return { year, month, day };
}

function frDateToIsoValue(date) {
  const parsed = parseFrDate(date);
  return parsed ? `${parsed.year}-${parsed.month}-${parsed.day}` : '';
}

function isoDateToFr(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function timeToPickerValue(time) {
  const match = /^(\d{2}):(\d{2})/.exec(String(time ?? '').trim());
  return match ? `${match[1]}:${match[2]}` : '';
}

function normalizeTimeValue(time) {
  const match = /^(\d{2}):(\d{2})/.exec(String(time ?? '').trim());
  return match ? `${match[1]}:${match[2]}` : '';
}

/** Builds an ISO instant from French date + 24h time (`jj/mm/aaaa` + `HH:mm`). */
function toIsoDateTime(date, time) {
  const frDate = parseFrDate(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(time ?? '').trim());
  if (!frDate || !timeMatch) return null;
  const [, hours, minutes, seconds = '00'] = timeMatch;
  const hour = Number(hours);
  const minute = Number(minutes);
  if (hour > 23 || minute > 59) return null;
  const parsed = new Date(
    `${frDate.year}-${frDate.month}-${frDate.day}T${hours}:${minutes}:${seconds}`,
  );
  if (Number.isNaN(parsed.getTime())) return null;
  // Reject impossible calendar dates that JS would roll over (e.g. 31/02).
  if (
    parsed.getFullYear() !== Number(frDate.year) ||
    parsed.getMonth() + 1 !== Number(frDate.month) ||
    parsed.getDate() !== Number(frDate.day)
  ) {
    return null;
  }
  return parsed.toISOString();
}

/**
 * Text field in French display format, with a native date/time picker trigger.
 * @param {{ kind: 'date' | 'time', label: string, name: string, value: string, onChange: Function, disabled?: boolean, required?: boolean }} props
 */
function PickerTextField({ kind, label, name, value, onChange, disabled, required }) {
  const inputId = useId();
  const pickerRef = useRef(null);
  const isDate = kind === 'date';
  const pickerValue = isDate ? frDateToIsoValue(value) : timeToPickerValue(value);

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker || disabled) return;
    if (typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
        return;
      } catch {
        // Fall through to click() when showPicker is blocked.
      }
    }
    picker.click();
  };

  const handlePickerChange = (event) => {
    const raw = event.target.value;
    const next = isDate ? isoDateToFr(raw) : normalizeTimeValue(raw);
    onChange({ target: { name, value: next } });
  };

  return (
    <div className={styles.pickerField}>
      <label htmlFor={inputId} className={styles.pickerLabel}>
        {label}
      </label>
      <div className={styles.pickerControl}>
        <input
          id={inputId}
          className={styles.pickerText}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={isDate ? 'jj/mm/aaaa' : 'HH:mm'}
          title={isDate ? 'Format : jj/mm/aaaa' : 'Format 24 h : HH:mm'}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
        />
        <input
          ref={pickerRef}
          className={styles.nativePicker}
          type={isDate ? 'date' : 'time'}
          value={pickerValue}
          onChange={handlePickerChange}
          disabled={disabled}
          tabIndex={-1}
          step={isDate ? undefined : 60}
          aria-label={
            isDate ? `Choisir ${label.toLowerCase()}` : `Choisir l'heure ${label.toLowerCase()}`
          }
        />
        <button
          type="button"
          className={styles.pickerButton}
          onClick={openPicker}
          disabled={disabled}
          aria-label={isDate ? 'Ouvrir le calendrier' : 'Ouvrir le sélecteur d’heure'}
        >
          <span className={isDate ? styles.iconCalendar : styles.iconClock} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function FloorPlanPage() {
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [equipmentFilters, setEquipmentFilters] = useState([]);
  const [minCapacity, setMinCapacity] = useState(1);
  const [selectedSpace, setSelectedSpace] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [values, setValues] = useState({ date: '', start: '', end: '' });
  const [formError, setFormError] = useState(null);

  const spacesQuery = useQuery({
    queryKey: ['spaces', typeFilter ?? 'all'],
    queryFn: () => listSpaces({ type: typeFilter }),
  });

  /** Full active catalog — used so equipment filters stay complete even when type ≠ Tous. */
  const catalogSpacesQuery = useQuery({
    queryKey: ['spaces', 'catalog'],
    queryFn: () => listSpaces(),
  });

  const occupancyQuery = useQuery({
    queryKey: ['occupancy'],
    queryFn: listOccupancy,
    refetchInterval: 60_000,
  });

  const occupancyBySpaceId = useMemo(() => {
    const map = new Map();
    for (const item of occupancyQuery.data ?? []) {
      map.set(item.spaceId, item.status);
    }
    return map;
  }, [occupancyQuery.data]);

  const spaceOccupancy = (spaceId) => occupancyBySpaceId.get(spaceId) ?? OCCUPANCY.FREE;

  const bookMutation = useMutation({
    mutationFn: createBooking,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
    },
  });

  const equipmentOptions = useMemo(() => {
    const labels = new Set();
    for (const space of catalogSpacesQuery.data ?? []) {
      for (const label of spaceEquipmentLabels(space)) {
        labels.add(label);
      }
    }
    return [...labels].sort((a, b) => a.localeCompare(b, 'fr'));
  }, [catalogSpacesQuery.data]);

  useEffect(() => {
    setEquipmentFilters((current) => current.filter((label) => equipmentOptions.includes(label)));
  }, [equipmentOptions]);

  const filteredSpaces = useMemo(() => {
    const spaces = spacesQuery.data ?? [];
    return spaces.filter((space) => {
      if (space.capacity < minCapacity) return false;
      if (equipmentFilters.length === 0) return true;
      const labels = spaceEquipmentLabels(space);
      return equipmentFilters.every((label) => labels.includes(label));
    });
  }, [spacesQuery.data, minCapacity, equipmentFilters]);

  const desks = filteredSpaces.filter((space) => space.spaceType === 'DESK');
  const rooms = filteredSpaces.filter((space) => space.spaceType === 'MEETING_ROOM');

  const handleTypeFilter = (type) => {
    setTypeFilter(type);
    setSelectedSpace(null);
    setBookingOpen(false);
    bookMutation.reset();
  };

  const toggleEquipment = (label) => {
    setEquipmentFilters((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  /** One click selects the space and opens the book form (BK-A01). */
  const openBookForm = (space) => {
    setSelectedSpace(space);
    setBookingOpen(true);
    setValues({ date: '', start: '', end: '' });
    setFormError(null);
    bookMutation.reset();
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFormError(null);
    if (bookMutation.isSuccess || bookMutation.isError) {
      bookMutation.reset();
    }
  };

  const startAnotherBooking = () => {
    setValues({ date: '', start: '', end: '' });
    setFormError(null);
    bookMutation.reset();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedSpace || bookMutation.isSuccess) return;
    const startsAt = toIsoDateTime(values.date, values.start);
    const endsAt = toIsoDateTime(values.date, values.end);
    if (!startsAt || !endsAt) {
      setFormError('Indiquez une date (jj/mm/aaaa) et des heures en 24 h (HH:mm).');
      return;
    }
    setFormError(null);
    bookMutation.mutate({
      spaceId: selectedSpace.id,
      startsAt,
      endsAt,
    });
  };

  const selectedEquipment = selectedSpace ? spaceEquipmentLabels(selectedSpace) : [];
  const selectedOccupancy = selectedSpace ? spaceOccupancy(selectedSpace.id) : OCCUPANCY.FREE;
  const reserveLabel =
    selectedSpace?.spaceType === 'MEETING_ROOM' ? 'Réserver cette salle' : 'Réserver ce poste';

  return (
    <section className={styles.page} aria-labelledby="plan-title">
      <aside className={styles.filters} aria-label="Filtres">
        <h2 className={styles.filtersHeading}>Filtres</h2>

        <div className={styles.filterBlock}>
          <p className={styles.filterLegend}>Type d&apos;espace</p>
          <div className={styles.choiceList} role="group" aria-label="Type d'espace">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={`${styles.choiceRow} ${
                  typeFilter === filter.type ? styles.choiceActive : ''
                }`}
                aria-pressed={typeFilter === filter.type}
                onClick={() => handleTypeFilter(filter.type)}
              >
                <span className={styles.radioMark} aria-hidden="true" />
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.filterBlock}>
          <p className={styles.filterLegend}>Équipements</p>
          {equipmentOptions.length === 0 ? (
            <p className={styles.filterEmpty}>Aucun équipement rattaché.</p>
          ) : (
            <div className={styles.choiceList}>
              {equipmentOptions.map((label) => (
                <label key={label} className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={equipmentFilters.includes(label)}
                    onChange={() => toggleEquipment(label)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className={styles.filterBlock}>
          <label className={styles.filterLegend} htmlFor="min-capacity">
            Capacité minimum
          </label>
          <input
            id="min-capacity"
            className={styles.capacityInput}
            type="number"
            min={1}
            value={minCapacity}
            onChange={(event) => setMinCapacity(Number(event.target.value) || 1)}
          />
        </div>
      </aside>

      <div className={styles.plan}>
        <header className={styles.planHeader}>
          <h1 id="plan-title" className={styles.title}>
            Plan des espaces
          </h1>
          <ul className={styles.legend} aria-label="Légende">
            <li>
              <span className={`${styles.swatch} ${styles.swatchFree}`} aria-hidden="true" />
              Libre
            </li>
            <li>
              <span className={`${styles.swatch} ${styles.swatchSoon}`} aria-hidden="true" />
              Réservé bientôt
            </li>
            <li>
              <span className={`${styles.swatch} ${styles.swatchBusy}`} aria-hidden="true" />
              Occupé
            </li>
          </ul>
        </header>

        {spacesQuery.isError && (
          <p role="alert" className={styles.alert}>
            {catalogErrorMessage(spacesQuery.error)}
          </p>
        )}

        {spacesQuery.isPending && <p className={styles.muted}>Chargement des espaces…</p>}

        {spacesQuery.isSuccess && filteredSpaces.length === 0 && (
          <p className={styles.muted}>Aucun espace ne correspond à ce filtre.</p>
        )}

        {desks.length > 0 && (
          <section className={styles.section} aria-label="Postes">
            <h2 className={styles.sectionTitle}>Open space — {desks.length} postes</h2>
            <ul className={styles.deskGrid}>
              {desks.map((space) => {
                const occupancy = spaceOccupancy(space.id);
                return (
                  <li key={space.id}>
                    <button
                      type="button"
                      className={`${styles.deskTile} ${OCCUPANCY_STYLE[occupancy]} ${
                        selectedSpace?.id === space.id ? styles.tileSelected : ''
                      }`}
                      aria-label={`${space.name} — ${OCCUPANCY_LABEL[occupancy]}`}
                      aria-pressed={selectedSpace?.id === space.id}
                      onClick={() => openBookForm(space)}
                    >
                      <span aria-hidden="true">{deskShortLabel(space.name)}</span>
                      <span className="sr-only">{space.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {rooms.length > 0 && (
          <section className={styles.section} aria-label="Salles de réunion">
            <h2 className={styles.sectionTitle}>Salles de réunion</h2>
            <ul className={styles.roomGrid}>
              {rooms.map((space) => {
                const labels = spaceEquipmentLabels(space);
                const occupancy = spaceOccupancy(space.id);
                return (
                  <li key={space.id}>
                    <button
                      type="button"
                      className={`${styles.roomCard} ${OCCUPANCY_STYLE[occupancy]} ${
                        selectedSpace?.id === space.id ? styles.tileSelected : ''
                      }`}
                      aria-label={`${space.name} — ${OCCUPANCY_LABEL[occupancy]}`}
                      aria-pressed={selectedSpace?.id === space.id}
                      onClick={() => openBookForm(space)}
                    >
                      <span className={styles.roomName}>{space.name}</span>
                      <span className={styles.roomMeta}>
                        {space.capacity} places
                        {labels.length > 0 ? ` · ${labels.join(', ')}` : ''}
                      </span>
                      <span className={styles.roomStatus}>{OCCUPANCY_LABEL[occupancy]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <aside className={styles.detail} aria-label="Détail de l'espace">
        {!selectedSpace && (
          <p className={styles.detailEmpty}>Sélectionnez un poste ou une salle pour réserver.</p>
        )}

        {selectedSpace && (
          <>
            <header className={styles.detailHeader}>
              <h2 className={styles.detailTitle}>{selectedSpace.name}</h2>
              <p className={styles.detailStatus}>{OCCUPANCY_LABEL[selectedOccupancy]}</p>
            </header>

            {selectedSpace.photoUrl ? (
              <img
                className={styles.photo}
                src={selectedSpace.photoUrl}
                alt={`Photo de ${selectedSpace.name}`}
              />
            ) : (
              <div className={styles.photoPlaceholder} aria-hidden="true">
                Pas encore de photo
              </div>
            )}

            <p className={styles.detailLine}>
              Capacité : {selectedSpace.capacity} place{selectedSpace.capacity > 1 ? 's' : ''}
            </p>

            {selectedEquipment.length > 0 && (
              <ul className={styles.tagList}>
                {selectedEquipment.map((label) => (
                  <li key={label} className={styles.tag}>
                    {label}
                  </li>
                ))}
              </ul>
            )}

            {!bookingOpen && (
              <Button type="button" fullWidth onClick={() => setBookingOpen(true)}>
                {reserveLabel}
              </Button>
            )}

            {bookingOpen && (
              <form
                className={styles.form}
                aria-label={`Réserver ${selectedSpace.name}`}
                onSubmit={handleSubmit}
                noValidate
              >
                {bookMutation.isSuccess && (
                  <p role="status" className={styles.status}>
                    Réservation confirmée.{' '}
                    <Link to="/mes-reservations" className={styles.inlineLink}>
                      Voir mes réservations
                    </Link>
                  </p>
                )}

                {(formError || bookMutation.isError) && (
                  <p role="alert" className={styles.alert}>
                    {formError ?? bookErrorMessage(bookMutation.error)}
                  </p>
                )}

                <PickerTextField
                  kind="date"
                  label="Date"
                  name="date"
                  value={values.date}
                  onChange={handleChange}
                  required
                  disabled={bookMutation.isSuccess}
                />
                <PickerTextField
                  kind="time"
                  label="Début"
                  name="start"
                  value={values.start}
                  onChange={handleChange}
                  required
                  disabled={bookMutation.isSuccess}
                />
                <PickerTextField
                  kind="time"
                  label="Fin"
                  name="end"
                  value={values.end}
                  onChange={handleChange}
                  required
                  disabled={bookMutation.isSuccess}
                />

                {bookMutation.isSuccess ? (
                  <Button type="button" fullWidth onClick={startAnotherBooking}>
                    Nouvelle réservation
                  </Button>
                ) : (
                  <Button type="submit" fullWidth disabled={bookMutation.isPending}>
                    {bookMutation.isPending ? 'Réservation…' : 'Confirmer'}
                  </Button>
                )}
              </form>
            )}
          </>
        )}
      </aside>
    </section>
  );
}
