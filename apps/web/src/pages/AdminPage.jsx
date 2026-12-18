import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import {
  approveMember,
  archiveSpace,
  createSpace,
  listPendingMembers,
  listSpaces,
} from '../features/admin/adminApi.js';
import { adminErrorMessage } from '../features/admin/errorMessages.js';
import styles from './AdminPage.module.css';

function memberDisplayName(member) {
  const fullName = [member.firstName, member.lastName].filter(Boolean).join(' ').trim();
  return fullName || member.email;
}

function spaceTypeLabel(spaceType) {
  return spaceType === 'MEETING_ROOM' ? 'Salle' : 'Poste';
}

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [spaceForm, setSpaceForm] = useState({
    name: '',
    spaceType: 'MEETING_ROOM',
    capacity: '4',
  });
  const [approveMessage, setApproveMessage] = useState('');
  const [spaceMessage, setSpaceMessage] = useState('');

  const pendingQuery = useQuery({
    queryKey: ['admin', 'pending-members'],
    queryFn: listPendingMembers,
  });

  const spacesQuery = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: listSpaces,
  });

  const approveMutation = useMutation({
    mutationFn: approveMember,
    onSuccess: () => {
      setApproveMessage('Membre approuvé.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending-members'] });
    },
  });

  const createSpaceMutation = useMutation({
    mutationFn: createSpace,
    onSuccess: () => {
      setSpaceMessage('Espace créé.');
      setSpaceForm({ name: '', spaceType: 'MEETING_ROOM', capacity: '4' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'spaces'] });
      queryClient.invalidateQueries({ queryKey: ['spaces'] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveSpace,
    onSuccess: () => {
      setSpaceMessage('Espace archivé.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'spaces'] });
      queryClient.invalidateQueries({ queryKey: ['spaces'] });
    },
  });

  const handleSpaceChange = (event) => {
    const { name, value } = event.target;
    setSpaceForm((current) => ({ ...current, [name]: value }));
  };

  const handleCreateSpace = (event) => {
    event.preventDefault();
    setSpaceMessage('');
    createSpaceMutation.mutate({
      name: spaceForm.name.trim(),
      spaceType: spaceForm.spaceType,
      capacity: spaceForm.spaceType === 'DESK' ? 1 : spaceForm.capacity,
    });
  };

  return (
    <section className={styles.page} aria-labelledby="admin-title">
      <h1 id="admin-title" className={styles.title}>
        Administration
      </h1>

      <section className={styles.section} aria-labelledby="pending-title">
        <h2 id="pending-title" className={styles.sectionTitle}>
          Inscriptions en attente
        </h2>

        {pendingQuery.isError && (
          <p role="alert" className={styles.alert}>
            {adminErrorMessage(pendingQuery.error)}
          </p>
        )}
        {approveMutation.isError && (
          <p role="alert" className={styles.alert}>
            {adminErrorMessage(approveMutation.error)}
          </p>
        )}
        {approveMessage && (
          <p role="status" className={styles.status}>
            {approveMessage}
          </p>
        )}

        {pendingQuery.isPending && <p className={styles.muted}>Chargement…</p>}

        {pendingQuery.isSuccess && pendingQuery.data.length === 0 && (
          <p className={styles.muted}>Aucune inscription en attente.</p>
        )}

        {pendingQuery.isSuccess && pendingQuery.data.length > 0 && (
          <ul className={styles.list}>
            {pendingQuery.data.map((member) => (
              <li key={member.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>{memberDisplayName(member)}</p>
                  <p className={styles.rowMeta}>{member.email}</p>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    setApproveMessage('');
                    approveMutation.mutate(member.id);
                  }}
                  disabled={approveMutation.isPending}
                >
                  Approuver
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="spaces-title">
        <h2 id="spaces-title" className={styles.sectionTitle}>
          Espaces
        </h2>

        {(spacesQuery.isError || createSpaceMutation.isError || archiveMutation.isError) && (
          <p role="alert" className={styles.alert}>
            {adminErrorMessage(
              spacesQuery.error || createSpaceMutation.error || archiveMutation.error,
            )}
          </p>
        )}
        {spaceMessage && (
          <p role="status" className={styles.status}>
            {spaceMessage}
          </p>
        )}

        <form className={styles.form} onSubmit={handleCreateSpace} aria-label="Créer un espace">
          <TextField
            label="Nom"
            name="name"
            value={spaceForm.name}
            onChange={handleSpaceChange}
            required
          />
          <div>
            <label htmlFor="space-type">Type</label>
            <select
              id="space-type"
              name="spaceType"
              value={spaceForm.spaceType}
              onChange={handleSpaceChange}
            >
              <option value="MEETING_ROOM">Salle de réunion</option>
              <option value="DESK">Poste</option>
            </select>
          </div>
          {spaceForm.spaceType === 'MEETING_ROOM' && (
            <TextField
              label="Capacité"
              name="capacity"
              type="number"
              min={1}
              value={spaceForm.capacity}
              onChange={handleSpaceChange}
              required
            />
          )}
          <div className={styles.formActions}>
            <Button type="submit" disabled={createSpaceMutation.isPending}>
              {createSpaceMutation.isPending ? 'Création…' : 'Créer'}
            </Button>
          </div>
        </form>

        {spacesQuery.isPending && <p className={styles.muted}>Chargement des espaces…</p>}

        {spacesQuery.isSuccess && spacesQuery.data.length === 0 && (
          <p className={styles.muted}>Aucun espace actif.</p>
        )}

        {spacesQuery.isSuccess && spacesQuery.data.length > 0 && (
          <ul className={styles.list}>
            {spacesQuery.data.map((space) => (
              <li key={space.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>{space.name}</p>
                  <p className={styles.rowMeta}>
                    {spaceTypeLabel(space.spaceType)} · {space.capacity} place
                    {space.capacity > 1 ? 's' : ''}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setSpaceMessage('');
                    archiveMutation.mutate(space.id);
                  }}
                  disabled={archiveMutation.isPending}
                >
                  Archiver
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
