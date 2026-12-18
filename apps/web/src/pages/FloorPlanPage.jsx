import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import BookSpaceForm, {
  buildBookRequest,
  emptyBookFormValues,
} from '../features/booking/BookSpaceForm.jsx';
import {
  createBooking,
  createRecurringBooking,
  listOccupancy,
  listWeeklyAvailability,
} from '../features/booking/bookingApi.js';
import { bookErrorMessage, catalogErrorMessage } from '../features/booking/errorMessages.js';
import { nextFreeSlots } from '../features/booking/nextFreeSlots.js';
import { listSpaces } from '../features/catalog/catalogApi.js';
import { listMemberDirectory } from '../features/identity/identityApi.js';
import { formatParisTime, formatParisTimeRange, startOfParisWeek } from '../lib/parisDateTime.js';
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

/** Detail-panel status line (mockup: “réservée à 11:00”). */
function detailStatusLine(info, spaceType) {
  const feminine = spaceType === 'MEETING_ROOM';
  if (info.status === OCCUPANCY.FREE) return 'libre';
  if (info.status === OCCUPANCY.SOON && info.startsAt) {
    return `${feminine ? 'réservée' : 'réservé'} à ${formatParisTime(info.startsAt)}`;
  }
  if (info.status === OCCUPANCY.BUSY && info.endsAt) {
    return `${feminine ? 'occupée' : 'occupé'} jusqu’à ${formatParisTime(info.endsAt)}`;
  }
  return OCCUPANCY_LABEL[info.status]?.toLowerCase() ?? '';
}

function deskShortLabel(name) {
  const match = String(name).match(/Poste\s+(\d+)/i);
  return match ? `P${Number(match[1])}` : name;
}

function spaceEquipmentLabels(space) {
  return (space.equipment ?? []).map((item) => item.label);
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

export default function FloorPlanPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSpaceId = searchParams.get('espace');
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [equipmentFilters, setEquipmentFilters] = useState([]);
  const [minCapacity, setMinCapacity] = useState(1);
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

  const selectedSpace = useMemo(() => {
    if (!requestedSpaceId) return null;
    const pool = catalogSpacesQuery.data ?? spacesQuery.data ?? [];
    return pool.find((space) => space.id === requestedSpaceId) ?? null;
  }, [requestedSpaceId, catalogSpacesQuery.data, spacesQuery.data]);

  const weekStart = useMemo(() => startOfParisWeek(), []);

  const availabilityQuery = useQuery({
    queryKey: ['availability-week', selectedSpace?.id, weekStart],
    queryFn: () => listWeeklyAvailability({ spaceId: selectedSpace.id, weekStart }),
    enabled: Boolean(selectedSpace?.id) && !bookingOpen,
  });

  const directoryQuery = useQuery({
    queryKey: ['member-directory'],
    queryFn: listMemberDirectory,
    enabled: bookingOpen && selectedSpace?.spaceType === 'MEETING_ROOM',
  });

  const freeSlots = useMemo(
    () =>
      nextFreeSlots({
        busySlots: availabilityQuery.data?.slots ?? [],
        now: new Date(),
        limit: 2,
      }),
    [availabilityQuery.data?.slots],
  );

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

  const resetBookingState = () => {
    setValues(emptyBookFormValues());
    setFormError(null);
    setLastResult(null);
    bookMutation.reset();
  };

  const handleTypeFilter = (type) => {
    setTypeFilter(type);
    setBookingOpen(false);
    resetBookingState();
    setSearchParams({}, { replace: true });
  };

  const toggleEquipment = (label) => {
    setEquipmentFilters((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  /** Select space → detail card only (form opens via “Réserver…”). */
  const selectSpace = (space) => {
    setBookingOpen(false);
    resetBookingState();
    setSearchParams(space?.id ? { espace: space.id } : {}, { replace: true });
  };

  const openBookingForm = (prefill = null) => {
    setValues({
      ...emptyBookFormValues(),
      ...(prefill ?? {}),
    });
    setFormError(null);
    setLastResult(null);
    bookMutation.reset();
    setBookingOpen(true);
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
  const reserveLabel =
    selectedSpace?.spaceType === 'MEETING_ROOM' ? 'Réserver cette salle' : 'Réserver ce poste';
  const statusToneClass =
    selectedOccupancy.status === OCCUPANCY.BUSY
      ? styles.detailStatusBusy
      : selectedOccupancy.status === OCCUPANCY.SOON
        ? styles.detailStatusSoon
        : styles.detailStatusFree;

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
                      onClick={() => selectSpace(space)}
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
                      onClick={() => selectSpace(space)}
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

        {selectedSpace && bookingOpen && (
          <>
            <header className={styles.detailHeader}>
              <h2 className={styles.detailTitle}>Réserver</h2>
              <p className={styles.detailMeta}>{spaceMetaLine(selectedSpace)}</p>
            </header>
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
              showInvitees={selectedSpace.spaceType === 'MEETING_ROOM'}
              inviteCandidates={Array.isArray(directoryQuery.data) ? directoryQuery.data : []}
            />
          </>
        )}

        {selectedSpace && !bookingOpen && (
          <>
            <header className={styles.detailHeader}>
              <h2 className={styles.detailTitle}>{selectedSpace.name}</h2>
              <p className={`${styles.detailStatus} ${statusToneClass}`}>
                {detailStatusLine(selectedOccupancy, selectedSpace.spaceType)}
              </p>
            </header>

            {selectedSpace.photoUrl ? (
              <img
                className={styles.photo}
                src={selectedSpace.photoUrl}
                alt={`Photo de ${selectedSpace.name}`}
              />
            ) : (
              <div className={styles.photoPlaceholder} aria-hidden="true">
                photo de {selectedSpace.spaceType === 'MEETING_ROOM' ? 'la salle' : 'l’espace'}
              </div>
            )}

            <p className={styles.detailLine}>
              capacité : {selectedSpace.capacity} place
              {selectedSpace.capacity > 1 ? 's' : ''}
            </p>

            {selectedEquipment.length > 0 && (
              <div className={styles.equipmentBlock}>
                <p className={styles.blockLabel}>équipements</p>
                <ul className={styles.tagList}>
                  {selectedEquipment.map((label) => (
                    <li key={label} className={styles.tag}>
                      {label}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className={styles.freeSlotsBlock}>
              <p className={styles.blockLabel}>prochains créneaux libres</p>
              {availabilityQuery.isPending && (
                <p className={styles.muted}>Chargement des créneaux…</p>
              )}
              {availabilityQuery.isError && (
                <p className={styles.muted}>Impossible de charger les créneaux.</p>
              )}
              {availabilityQuery.isSuccess && freeSlots.length === 0 && (
                <p className={styles.muted}>Aucun créneau libre aujourd’hui ou demain.</p>
              )}
              {freeSlots.length > 0 && (
                <ul className={styles.freeSlotList}>
                  {freeSlots.map((slot) => (
                    <li key={`${slot.dayIso}-${slot.start}-${slot.end}`}>
                      <button
                        type="button"
                        className={styles.freeSlot}
                        onClick={() =>
                          openBookingForm({
                            date: slot.dateFr,
                            start: slot.start,
                            end: slot.end,
                          })
                        }
                      >
                        {slot.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Button type="button" fullWidth onClick={() => openBookingForm()}>
              {reserveLabel}
            </Button>
          </>
        )}
      </aside>
    </section>
  );
}
