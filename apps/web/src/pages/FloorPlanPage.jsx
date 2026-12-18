import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import BookSpaceForm, {
  buildBookRequest,
  emptyBookFormValues,
} from '../features/booking/BookSpaceForm.jsx';
import {
  createBooking,
  createRecurringBooking,
  listOccupancy,
} from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import { formatParisTime, formatParisTimeRange } from '../lib/parisDateTime.js';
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

const FREE_OCCUPANCY = { status: OCCUPANCY.FREE, startsAt: null, endsAt: null };

function occupancyCaption(info) {
  if (!info?.startsAt || !info?.endsAt) return null;
  if (info.status === OCCUPANCY.SOON) return formatParisTimeRange(info.startsAt, info.endsAt);
  if (info.status === OCCUPANCY.BUSY) return `jusqu’à ${formatParisTime(info.endsAt)}`;
  return null;
}

function occupancyAriaLabel(spaceName, info) {
  const label = OCCUPANCY_LABEL[info.status] ?? OCCUPANCY_LABEL.FREE;
  const caption = occupancyCaption(info);
  return caption ? `${spaceName} — ${label} (${caption})` : `${spaceName} — ${label}`;
}

function deskShortLabel(name) {
  const match = String(name).match(/Poste\s+(\d+)/i);
  return match ? `P${Number(match[1])}` : name;
}

function spaceEquipmentLabels(space) {
  return (space.equipment ?? []).map((item) => item.label);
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

export default function FloorPlanPage() {
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [equipmentFilters, setEquipmentFilters] = useState([]);
  const [minCapacity, setMinCapacity] = useState(1);
  const [selectedSpace, setSelectedSpace] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [values, setValues] = useState(() => emptyBookFormValues());
  const [formError, setFormError] = useState(null);
  const [lastResult, setLastResult] = useState(null);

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
      map.set(item.spaceId, {
        status: item.status,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
      });
    }
    return map;
  }, [occupancyQuery.data]);

  const spaceOccupancy = (spaceId) => occupancyBySpaceId.get(spaceId) ?? FREE_OCCUPANCY;

  const bookMutation = useMutation({
    mutationFn: async (request) => {
      if (request.kind === 'recurring') {
        return createRecurringBooking(request.payload);
      }
      return createBooking(request.payload);
    },
    onSuccess: (result) => {
      setLastResult(result);
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
      queryClient.invalidateQueries({ queryKey: ['availability-week'] });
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
    setLastResult(null);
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
    setValues(emptyBookFormValues());
    setFormError(null);
    setLastResult(null);
    bookMutation.reset();
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFormError(null);
    setLastResult(null);
    if (bookMutation.isSuccess || bookMutation.isError) {
      bookMutation.reset();
    }
  };

  const startAnotherBooking = () => {
    setValues(emptyBookFormValues());
    setFormError(null);
    setLastResult(null);
    bookMutation.reset();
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

  const selectedEquipment = selectedSpace ? spaceEquipmentLabels(selectedSpace) : [];
  const selectedOccupancy = selectedSpace ? spaceOccupancy(selectedSpace.id) : FREE_OCCUPANCY;
  const selectedOccupancyCaption = occupancyCaption(selectedOccupancy);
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
                      className={`${styles.deskTile} ${OCCUPANCY_STYLE[occupancy.status]} ${
                        selectedSpace?.id === space.id ? styles.tileSelected : ''
                      }`}
                      aria-label={occupancyAriaLabel(space.name, occupancy)}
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
                const caption = occupancyCaption(occupancy);
                return (
                  <li key={space.id}>
                    <button
                      type="button"
                      className={`${styles.roomCard} ${OCCUPANCY_STYLE[occupancy.status]} ${
                        selectedSpace?.id === space.id ? styles.tileSelected : ''
                      }`}
                      aria-label={occupancyAriaLabel(space.name, occupancy)}
                      aria-pressed={selectedSpace?.id === space.id}
                      onClick={() => openBookForm(space)}
                    >
                      <span className={styles.roomName}>{space.name}</span>
                      <span className={styles.roomMeta}>
                        {space.capacity} places
                        {labels.length > 0 ? ` · ${labels.join(', ')}` : ''}
                      </span>
                      <span className={styles.roomStatus}>{OCCUPANCY_LABEL[occupancy.status]}</span>
                      {caption && <span className={styles.roomSlot}>{caption}</span>}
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
              <p className={styles.detailStatus}>{OCCUPANCY_LABEL[selectedOccupancy.status]}</p>
              {selectedOccupancyCaption && (
                <p className={styles.detailSlot}>{selectedOccupancyCaption}</p>
              )}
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
                onStartAnother={startAnotherBooking}
              />
            )}
          </>
        )}
      </aside>
    </section>
  );
}
