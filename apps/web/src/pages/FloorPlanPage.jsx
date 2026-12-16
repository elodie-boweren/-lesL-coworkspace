import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { createBooking } from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import styles from './FloorPlanPage.module.css';

const TYPE_FILTERS = [
  { id: 'all', label: 'Tous', type: undefined },
  { id: 'desks', label: 'Postes', type: 'DESK' },
  { id: 'rooms', label: 'Salles de réunion', type: 'MEETING_ROOM' },
];

const EQUIPMENT_FILTERS = ['Vidéoprojecteur', 'Écran', 'Tableau blanc'];

function deskShortLabel(name) {
  const match = String(name).match(/Poste\s+(\d+)/i);
  return match ? `P${Number(match[1])}` : name;
}

function spaceEquipmentLabels(space) {
  return (space.equipment ?? []).map((item) => item.label);
}

function toIsoDateTime(date, time) {
  return new Date(`${date}T${time}:00`).toISOString();
}

export default function FloorPlanPage() {
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [equipmentFilters, setEquipmentFilters] = useState([]);
  const [minCapacity, setMinCapacity] = useState(1);
  const [selectedSpace, setSelectedSpace] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [values, setValues] = useState({ date: '', start: '', end: '' });

  const spacesQuery = useQuery({
    queryKey: ['spaces', typeFilter ?? 'all'],
    queryFn: () => listSpaces({ type: typeFilter }),
  });

  const bookMutation = useMutation({
    mutationFn: createBooking,
  });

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
    bookMutation.reset();
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedSpace) return;
    bookMutation.mutate({
      spaceId: selectedSpace.id,
      startsAt: toIsoDateTime(values.date, values.start),
      endsAt: toIsoDateTime(values.date, values.end),
    });
  };

  const selectedEquipment = selectedSpace ? spaceEquipmentLabels(selectedSpace) : [];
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
          <div className={styles.choiceList}>
            {EQUIPMENT_FILTERS.map((label) => (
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
              {desks.map((space) => (
                <li key={space.id}>
                  <button
                    type="button"
                    className={`${styles.deskTile} ${styles.statusFree} ${
                      selectedSpace?.id === space.id ? styles.tileSelected : ''
                    }`}
                    aria-label={`Réserver ${space.name}`}
                    aria-pressed={selectedSpace?.id === space.id}
                    onClick={() => openBookForm(space)}
                  >
                    <span aria-hidden="true">{deskShortLabel(space.name)}</span>
                    <span className="sr-only">{space.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {rooms.length > 0 && (
          <section className={styles.section} aria-label="Salles de réunion">
            <h2 className={styles.sectionTitle}>Salles de réunion</h2>
            <ul className={styles.roomGrid}>
              {rooms.map((space) => {
                const labels = spaceEquipmentLabels(space);
                return (
                  <li key={space.id}>
                    <button
                      type="button"
                      className={`${styles.roomCard} ${styles.statusFree} ${
                        selectedSpace?.id === space.id ? styles.tileSelected : ''
                      }`}
                      aria-label={`Réserver ${space.name}`}
                      aria-pressed={selectedSpace?.id === space.id}
                      onClick={() => openBookForm(space)}
                    >
                      <span className={styles.roomName}>{space.name}</span>
                      <span className={styles.roomMeta}>
                        {space.capacity} places
                        {labels.length > 0 ? ` · ${labels.join(', ')}` : ''}
                      </span>
                      <span className={styles.roomStatus}>Libre</span>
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
              <p className={styles.detailStatus}>Libre</p>
            </header>

            <div className={styles.photoPlaceholder} aria-hidden="true">
              Photo de la salle
            </div>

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
                    Réservation confirmée.
                  </p>
                )}

                {bookMutation.isError && (
                  <p role="alert" className={styles.alert}>
                    {bookErrorMessage(bookMutation.error)}
                  </p>
                )}

                <TextField
                  label="Date"
                  name="date"
                  type="date"
                  value={values.date}
                  onChange={handleChange}
                  required
                />
                <TextField
                  label="Début"
                  name="start"
                  type="time"
                  value={values.start}
                  onChange={handleChange}
                  required
                />
                <TextField
                  label="Fin"
                  name="end"
                  type="time"
                  value={values.end}
                  onChange={handleChange}
                  required
                />

                <Button type="submit" fullWidth disabled={bookMutation.isPending}>
                  {bookMutation.isPending ? 'Réservation…' : 'Confirmer'}
                </Button>
              </form>
            )}
          </>
        )}
      </aside>
    </section>
  );
}
