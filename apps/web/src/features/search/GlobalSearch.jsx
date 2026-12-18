import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatParisSlot } from '../../lib/parisDateTime.js';
import { globalSearch } from './searchApi.js';
import { useDebouncedValue } from './useDebouncedValue.js';
import styles from './GlobalSearch.module.css';

const DEBOUNCE_MS = 250;

function spaceCaption(space) {
  const typeLabel = space.spaceType === 'MEETING_ROOM' ? 'Salle' : 'Poste';
  const equipment = (space.equipment ?? []).map((item) => item.label);
  return [typeLabel, space.isArchived ? 'archivé' : null, ...equipment].filter(Boolean).join(' · ');
}

function bookingCaption(booking) {
  const slot = formatParisSlot(booking.startsAt, booking.endsAt);
  return booking.title ? `${slot} · ${booking.title}` : slot;
}

export default function GlobalSearch() {
  const navigate = useNavigate();
  const listId = useId();
  const rootRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmed = query.trim();
  const debouncedQuery = useDebouncedValue(trimmed, DEBOUNCE_MS);
  const canSearch = debouncedQuery.length > 0;

  const searchQuery = useQuery({
    queryKey: ['search', debouncedQuery],
    queryFn: () => globalSearch(debouncedQuery),
    enabled: canSearch,
  });

  const spaces = searchQuery.data?.spaces ?? [];
  const bookings = searchQuery.data?.bookings ?? [];
  const hits = [
    ...spaces.map((space) => ({ kind: 'space', item: space })),
    ...bookings.map((booking) => ({ kind: 'booking', item: booking })),
  ];
  const showPanel = open && trimmed.length > 0;

  useEffect(() => {
    if (!showPanel) return undefined;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showPanel]);

  const closeAndClear = () => {
    setOpen(false);
    setQuery('');
  };

  const goToHit = (hit) => {
    if (!hit) return;
    if (hit.kind === 'space') {
      const space = hit.item;
      navigate(space.isArchived ? '/admin' : `/plan?espace=${encodeURIComponent(space.id)}`);
    } else {
      navigate(`/mes-reservations?reservation=${encodeURIComponent(hit.item.id)}`);
    }
    closeAndClear();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (hits.length > 0) goToHit(hits[activeIndex] ?? hits[0]);
    else if (trimmed) setOpen(true);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!showPanel || hits.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % hits.length);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + hits.length) % hits.length);
    }
  };

  return (
    <div className={styles.search} ref={rootRef}>
      <form className={styles.form} role="search" onSubmit={handleSubmit}>
        <label htmlFor="global-search" className="sr-only">
          Rechercher un espace ou une réservation
        </label>
        <input
          id="global-search"
          type="search"
          className={styles.searchInput}
          placeholder="rechercher un espace…"
          autoComplete="off"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && hits[activeIndex] ? `${listId}-${activeIndex}` : undefined
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => {
            if (trimmed) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
      </form>

      {showPanel && (
        <div
          className={styles.panel}
          id={listId}
          role="listbox"
          aria-label="Résultats de recherche"
        >
          {searchQuery.isPending && <p className={styles.status}>Recherche…</p>}
          {searchQuery.isError && (
            <p className={styles.status} role="alert">
              Impossible de lancer la recherche.
            </p>
          )}
          {searchQuery.isSuccess && hits.length === 0 && (
            <p className={styles.status}>Aucun résultat pour « {debouncedQuery} ».</p>
          )}
          {searchQuery.isSuccess && spaces.length > 0 && (
            <section className={styles.group} aria-label="Espaces">
              <p className={styles.groupTitle}>Espaces</p>
              <ul className={styles.list}>
                {spaces.map((space, index) => (
                  <li key={space.id}>
                    <button
                      type="button"
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={activeIndex === index}
                      className={`${styles.hit} ${activeIndex === index ? styles.hitActive : ''}`}
                      aria-label={space.name}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => goToHit({ kind: 'space', item: space })}
                    >
                      <span className={styles.hitTitle}>{space.name}</span>
                      <span className={styles.hitMeta}>{spaceCaption(space)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {searchQuery.isSuccess && bookings.length > 0 && (
            <section className={styles.group} aria-label="Réservations">
              <p className={styles.groupTitle}>Réservations</p>
              <ul className={styles.list}>
                {bookings.map((booking, bookingIndex) => {
                  const index = spaces.length + bookingIndex;
                  return (
                    <li key={booking.id}>
                      <button
                        type="button"
                        id={`${listId}-${index}`}
                        role="option"
                        aria-selected={activeIndex === index}
                        className={`${styles.hit} ${activeIndex === index ? styles.hitActive : ''}`}
                        aria-label={[booking.spaceName, booking.title].filter(Boolean).join(' — ')}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => goToHit({ kind: 'booking', item: booking })}
                      >
                        <span className={styles.hitTitle}>
                          {booking.spaceName ?? 'Réservation'}
                        </span>
                        <span className={styles.hitMeta}>{bookingCaption(booking)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
