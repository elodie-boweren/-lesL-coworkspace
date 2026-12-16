import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { createBooking } from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import styles from './FloorPlanPage.module.css';

const TYPE_FILTERS = [
  { id: 'all', label: 'Tous', type: undefined },
  { id: 'desks', label: 'Postes', type: 'DESK' },
  { id: 'rooms', label: 'Salles', type: 'MEETING_ROOM' },
];

function spaceTypeLabel(spaceType) {
  return spaceType === 'MEETING_ROOM' ? 'Salle de réunion' : 'Poste';
}

function toIsoDateTime(date, time) {
  return new Date(`${date}T${time}:00`).toISOString();
}

export default function FloorPlanPage() {
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [selectedSpace, setSelectedSpace] = useState(null);
  const [values, setValues] = useState({ date: '', start: '', end: '' });

  const spacesQuery = useQuery({
    queryKey: ['spaces', typeFilter ?? 'all'],
    queryFn: () => listSpaces({ type: typeFilter }),
  });

  const bookMutation = useMutation({
    mutationFn: createBooking,
  });

  const handleFilter = (type) => {
    setTypeFilter(type);
    setSelectedSpace(null);
    bookMutation.reset();
  };

  const openBookForm = (space) => {
    setSelectedSpace(space);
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

  return (
    <section className={styles.page} aria-labelledby="plan-title">
      <header className={styles.header}>
        <h1 id="plan-title" className={styles.title}>
          Plan des espaces
        </h1>
        <p className={styles.subtitle}>Choisissez un espace, puis réservez un créneau.</p>
      </header>

      <div className={styles.layout}>
        <aside className={styles.filters} aria-label="Filtres">
          <p className={styles.filtersTitle}>Type d&apos;espace</p>
          <div className={styles.filterGroup} role="group" aria-label="Type d'espace">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={`${styles.filterButton} ${
                  typeFilter === filter.type ? styles.filterActive : ''
                }`}
                aria-pressed={typeFilter === filter.type}
                onClick={() => handleFilter(filter.type)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </aside>

        <div className={styles.main}>
          {spacesQuery.isError && (
            <p role="alert" className={styles.alert}>
              {catalogErrorMessage(spacesQuery.error)}
            </p>
          )}

          {spacesQuery.isPending && <p className={styles.muted}>Chargement des espaces…</p>}

          {spacesQuery.isSuccess && spacesQuery.data.length === 0 && (
            <p className={styles.muted}>Aucun espace ne correspond à ce filtre.</p>
          )}

          {spacesQuery.isSuccess && spacesQuery.data.length > 0 && (
            <ul className={styles.spaceGrid}>
              {spacesQuery.data.map((space) => (
                <li
                  key={space.id}
                  className={`${styles.spaceCard} ${
                    selectedSpace?.id === space.id ? styles.spaceSelected : ''
                  }`}
                >
                  <h2 className={styles.spaceName}>{space.name}</h2>
                  <p className={styles.spaceMeta}>
                    {spaceTypeLabel(space.spaceType)} · {space.capacity} place
                    {space.capacity > 1 ? 's' : ''}
                  </p>
                  <Button type="button" onClick={() => openBookForm(space)}>
                    Réserver {space.name}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {selectedSpace && (
            <div className={styles.bookPanel}>
              <h2 className={styles.bookTitle}>Réserver {selectedSpace.name}</h2>

              {bookMutation.isSuccess && (
                <p role="status" className={styles.status}>
                  Réservation confirmée.
                </p>
              )}

              <form
                className={styles.form}
                aria-label={`Réserver ${selectedSpace.name}`}
                onSubmit={handleSubmit}
                noValidate
              >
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

                <Button type="submit" disabled={bookMutation.isPending}>
                  {bookMutation.isPending ? 'Réservation…' : 'Confirmer'}
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
