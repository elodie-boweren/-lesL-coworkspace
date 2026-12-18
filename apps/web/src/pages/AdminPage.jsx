import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import PickerTextField from '../components/ui/PickerTextField.jsx';
import TextField from '../components/ui/TextField.jsx';
import {
  approveMember,
  archiveSpace,
  attachEquipmentToSpace,
  clearSpacePhoto,
  createEquipment,
  clearMemberPhoto,
  createSpace,
  deactivateMember,
  deleteEquipment,
  detachEquipmentFromSpace,
  exportBookingsPdf,
  fetchDashboard,
  getMember,
  listEquipment,
  listMemberBookings,
  listMembers,
  listPendingMembers,
  listSpaces,
  reactivateMember,
  unarchiveSpace,
  updateEquipment,
  updateMember,
  updateSpace,
  uploadSpacePhoto,
} from '../features/admin/adminApi.js';
import { adminErrorMessage } from '../features/admin/errorMessages.js';
import { cancelBooking, rescheduleBooking } from '../features/booking/bookingApi.js';
import { bookErrorMessage } from '../features/booking/errorMessages.js';
import { useAuth } from '../features/identity/authContext.js';
import {
  formatParisSlot,
  isoInstantToFrDate,
  isoInstantToParisTime,
  toIsoDateTime,
} from '../lib/parisDateTime.js';
import styles from './AdminPage.module.css';

function memberDisplayName(member) {
  const fullName = [member.firstName, member.lastName].filter(Boolean).join(' ').trim();
  return fullName || member.email;
}

function accountStatusLabel(status) {
  if (status === 'ACTIVE') return 'actif';
  if (status === 'INACTIVE') return 'inactif';
  if (status === 'PENDING_APPROVAL') return 'en attente d’approbation';
  if (status === 'PENDING_EMAIL_VERIFICATION') return 'e-mail non confirmé';
  return status;
}

function spaceTypeLabel(spaceType) {
  return spaceType === 'MEETING_ROOM' ? 'Salle' : 'Poste';
}

function isUpcomingBooking(booking, now = new Date()) {
  return booking.status === 'CONFIRMED' && new Date(booking.endsAt).getTime() > now.getTime();
}

const MODIFICATION_DEADLINE_MS = 60 * 60 * 1000;

function isModificationLocked(booking, now = new Date()) {
  if (booking.status !== 'CONFIRMED') return false;
  return now.getTime() > new Date(booking.startsAt).getTime() - MODIFICATION_DEADLINE_MS;
}

function bookingToFormValues(booking) {
  return {
    date: isoInstantToFrDate(booking.startsAt),
    start: isoInstantToParisTime(booking.startsAt),
    end: isoInstantToParisTime(booking.endsAt),
    spaceId: booking.spaceId,
  };
}

function bookingStatusLabel(booking, now = new Date()) {
  if (booking.status === 'CANCELLED') return 'Annulée';
  if (isUpcomingBooking(booking, now)) return 'Confirmée';
  return 'Terminée';
}

function invalidateCatalog(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'spaces'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'equipment'] });
  queryClient.invalidateQueries({ queryKey: ['spaces'] });
}

export default function AdminPage() {
  const queryClient = useQueryClient();
  const { member: currentMember } = useAuth();
  const modalTitleId = useId();
  const memberModalTitleId = useId();
  const [spaceForm, setSpaceForm] = useState({
    name: '',
    spaceType: 'MEETING_ROOM',
    capacity: '4',
  });
  const [editSpaceForm, setEditSpaceForm] = useState({ name: '', capacity: '' });
  const [equipmentLabel, setEquipmentLabel] = useState('');
  const [editingEquipmentId, setEditingEquipmentId] = useState(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [selectedSpaceId, setSelectedSpaceId] = useState(null);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [memberForm, setMemberForm] = useState({ firstName: '', lastName: '', phone: '' });
  const [editingBookingId, setEditingBookingId] = useState(null);
  const [bookingEditForm, setBookingEditForm] = useState({
    date: '',
    start: '',
    end: '',
    spaceId: '',
  });
  const [bookingEditError, setBookingEditError] = useState('');
  const [attachEquipmentId, setAttachEquipmentId] = useState('');
  const [approveMessage, setApproveMessage] = useState('');
  const [spaceMessage, setSpaceMessage] = useState('');
  const [equipmentMessage, setEquipmentMessage] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [memberModalMessage, setMemberModalMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const [exportPending, setExportPending] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: fetchDashboard,
  });

  const pendingQuery = useQuery({
    queryKey: ['admin', 'pending-members'],
    queryFn: listPendingMembers,
  });

  const membersQuery = useQuery({
    queryKey: ['admin', 'members'],
    queryFn: listMembers,
  });

  const managedMembers = (membersQuery.data ?? []).filter(
    (member) => member.accountStatus === 'ACTIVE' || member.accountStatus === 'INACTIVE',
  );
  const activeMembers = managedMembers.filter((member) => member.accountStatus === 'ACTIVE');
  const inactiveMembers = managedMembers.filter((member) => member.accountStatus === 'INACTIVE');
  const pendingCount = pendingQuery.data?.length ?? 0;
  const occupancyRatio = dashboardQuery.data?.weeklyOccupancyRate ?? 0;
  const occupancyPercent = occupancyRatio * 100;
  const occupancyLabel = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(occupancyPercent);

  const spacesQuery = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: () => listSpaces({ includeArchived: true }),
  });

  const equipmentQuery = useQuery({
    queryKey: ['admin', 'equipment'],
    queryFn: listEquipment,
  });

  const memberDetailQuery = useQuery({
    queryKey: ['admin', 'members', selectedMemberId],
    queryFn: () => getMember(selectedMemberId),
    enabled: Boolean(selectedMemberId),
  });

  const memberBookingsQuery = useQuery({
    queryKey: ['admin', 'members', selectedMemberId, 'bookings'],
    queryFn: () => listMemberBookings(selectedMemberId),
    enabled: Boolean(selectedMemberId),
  });

  const activeSpaces = (spacesQuery.data ?? []).filter((space) => !space.isArchived);
  const archivedSpaces = (spacesQuery.data ?? []).filter((space) => space.isArchived);
  const equipmentList = equipmentQuery.data ?? [];
  const selectedSpace = (spacesQuery.data ?? []).find((space) => space.id === selectedSpaceId);
  const availableEquipmentForAttach = equipmentList.filter(
    (item) => !(selectedSpace?.equipment ?? []).some((attached) => attached.id === item.id),
  );

  useEffect(() => {
    if (!selectedSpace) return;
    setEditSpaceForm({
      name: selectedSpace.name,
      capacity: String(selectedSpace.capacity),
    });
  }, [selectedSpace]);

  useEffect(() => {
    if (!memberDetailQuery.data) return;
    setMemberForm({
      firstName: memberDetailQuery.data.firstName ?? '',
      lastName: memberDetailQuery.data.lastName ?? '',
      phone: memberDetailQuery.data.phone ?? '',
    });
  }, [memberDetailQuery.data]);

  useEffect(() => {
    if (!selectedSpaceId && !selectedMemberId) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (selectedMemberId) {
        setSelectedMemberId(null);
        setMemberModalMessage('');
        setEditingBookingId(null);
        setBookingEditError('');
        return;
      }
      setSelectedSpaceId(null);
      setAttachEquipmentId('');
      setModalMessage('');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSpaceId, selectedMemberId]);

  const approveMutation = useMutation({
    mutationFn: approveMember,
    onSuccess: () => {
      setApproveMessage('Membre approuvé.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending-members'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: deactivateMember,
    onSuccess: () => {
      setMemberModalMessage('Compte désactivé.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: reactivateMember,
    onSuccess: () => {
      setMemberModalMessage('Compte réactivé.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: ({ memberId, ...payload }) => updateMember(memberId, payload),
    onSuccess: () => {
      setMemberModalMessage('Informations enregistrées.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending-members'] });
    },
  });

  const clearMemberPhotoMutation = useMutation({
    mutationFn: clearMemberPhoto,
    onSuccess: () => {
      setMemberModalMessage('Photo supprimée.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
    },
  });

  const cancelMemberBookingMutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => {
      setMemberModalMessage('Réservation annulée.');
      setEditingBookingId(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'members', selectedMemberId, 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
    },
  });

  const rescheduleMemberBookingMutation = useMutation({
    mutationFn: rescheduleBooking,
    onSuccess: () => {
      setMemberModalMessage('Réservation mise à jour.');
      setEditingBookingId(null);
      setBookingEditError('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'members', selectedMemberId, 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['occupancy'] });
    },
  });

  const memberStatusError =
    deactivateMutation.error ?? reactivateMutation.error ?? null;
  const selectedMember = memberDetailQuery.data;
  const memberBookings = memberBookingsQuery.data ?? [];
  const upcomingMemberBookings = memberBookings
    .filter((booking) => isUpcomingBooking(booking))
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  const pastMemberBookings = memberBookings
    .filter((booking) => !isUpcomingBooking(booking))
    .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
  const memberActionError =
    memberDetailQuery.error ||
    memberBookingsQuery.error ||
    updateMemberMutation.error ||
    clearMemberPhotoMutation.error ||
    deactivateMutation.error ||
    reactivateMutation.error;

  const createSpaceMutation = useMutation({
    mutationFn: createSpace,
    onSuccess: () => {
      setSpaceMessage('Espace créé.');
      setSpaceForm({ name: '', spaceType: 'MEETING_ROOM', capacity: '4' });
      invalidateCatalog(queryClient);
    },
  });

  const updateSpaceMutation = useMutation({
    mutationFn: ({ spaceId, name, capacity }) => updateSpace(spaceId, { name, capacity }),
    onSuccess: () => {
      setModalMessage('Espace mis à jour.');
      setSpaceMessage('Espace mis à jour.');
      invalidateCatalog(queryClient);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: archiveSpace,
    onSuccess: () => {
      setModalMessage('Espace archivé.');
      setSpaceMessage('Espace archivé.');
      invalidateCatalog(queryClient);
    },
  });

  const unarchiveMutation = useMutation({
    mutationFn: unarchiveSpace,
    onSuccess: () => {
      setModalMessage('Espace remis visible.');
      setSpaceMessage('Espace remis visible.');
      invalidateCatalog(queryClient);
    },
  });

  const createEquipmentMutation = useMutation({
    mutationFn: createEquipment,
    onSuccess: () => {
      setEquipmentMessage('Équipement créé.');
      setEquipmentLabel('');
      invalidateCatalog(queryClient);
    },
  });

  const updateEquipmentMutation = useMutation({
    mutationFn: ({ equipmentId, label }) => updateEquipment(equipmentId, { label }),
    onSuccess: () => {
      setEquipmentMessage('Équipement renommé.');
      setEditingEquipmentId(null);
      setEditingLabel('');
      invalidateCatalog(queryClient);
    },
  });

  const deleteEquipmentMutation = useMutation({
    mutationFn: deleteEquipment,
    onSuccess: () => {
      setEquipmentMessage('Équipement supprimé.');
      invalidateCatalog(queryClient);
    },
  });

  const attachMutation = useMutation({
    mutationFn: ({ spaceId, equipmentId }) => attachEquipmentToSpace(spaceId, equipmentId),
    onSuccess: () => {
      setModalMessage('Équipement attaché.');
      setAttachEquipmentId('');
      invalidateCatalog(queryClient);
    },
  });

  const detachMutation = useMutation({
    mutationFn: ({ spaceId, equipmentId }) => detachEquipmentFromSpace(spaceId, equipmentId),
    onSuccess: () => {
      setModalMessage('Équipement détaché.');
      invalidateCatalog(queryClient);
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: ({ spaceId, file }) => uploadSpacePhoto(spaceId, file),
    onSuccess: () => {
      setModalMessage('Photo enregistrée.');
      invalidateCatalog(queryClient);
    },
  });

  const clearPhotoMutation = useMutation({
    mutationFn: clearSpacePhoto,
    onSuccess: () => {
      setModalMessage('Photo supprimée.');
      invalidateCatalog(queryClient);
    },
  });

  const closeSpaceModal = () => {
    setSelectedSpaceId(null);
    setAttachEquipmentId('');
    setModalMessage('');
    updateSpaceMutation.reset();
  };

  const openSpaceModal = (spaceId) => {
    setSelectedMemberId(null);
    setSelectedSpaceId(spaceId);
    setAttachEquipmentId('');
    setModalMessage('');
    updateSpaceMutation.reset();
  };

  const closeMemberModal = () => {
    setSelectedMemberId(null);
    setMemberModalMessage('');
    setEditingBookingId(null);
    setBookingEditError('');
    updateMemberMutation.reset();
    clearMemberPhotoMutation.reset();
    cancelMemberBookingMutation.reset();
    rescheduleMemberBookingMutation.reset();
  };

  const openMemberModal = (memberId) => {
    setSelectedSpaceId(null);
    setSelectedMemberId(memberId);
    setMemberModalMessage('');
    setEditingBookingId(null);
    setBookingEditError('');
    updateMemberMutation.reset();
    clearMemberPhotoMutation.reset();
    cancelMemberBookingMutation.reset();
    rescheduleMemberBookingMutation.reset();
  };

  const handleSpaceChange = (event) => {
    const { name, value } = event.target;
    setSpaceForm((current) => ({ ...current, [name]: value }));
  };

  const handleEditSpaceChange = (event) => {
    const { name, value } = event.target;
    setEditSpaceForm((current) => ({ ...current, [name]: value }));
    if (updateSpaceMutation.isError) updateSpaceMutation.reset();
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

  const handleUpdateSpace = (event) => {
    event.preventDefault();
    if (!selectedSpace) return;
    setModalMessage('');
    const payload = { spaceId: selectedSpace.id, name: editSpaceForm.name.trim() };
    if (selectedSpace.spaceType === 'MEETING_ROOM') {
      payload.capacity = editSpaceForm.capacity;
    }
    updateSpaceMutation.mutate(payload);
  };

  const handleCreateEquipment = (event) => {
    event.preventDefault();
    setEquipmentMessage('');
    createEquipmentMutation.mutate({ label: equipmentLabel.trim() });
  };

  const handleRenameEquipment = (event) => {
    event.preventDefault();
    if (!editingEquipmentId) return;
    setEquipmentMessage('');
    updateEquipmentMutation.mutate({
      equipmentId: editingEquipmentId,
      label: editingLabel.trim(),
    });
  };

  const handleAttach = (event) => {
    event.preventDefault();
    if (!selectedSpace || !attachEquipmentId) return;
    setModalMessage('');
    attachMutation.mutate({ spaceId: selectedSpace.id, equipmentId: attachEquipmentId });
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!selectedSpace || !file) return;
    setModalMessage('');
    uploadPhotoMutation.mutate({ spaceId: selectedSpace.id, file });
  };

  const spaceActionError =
    spacesQuery.error ||
    createSpaceMutation.error ||
    updateSpaceMutation.error ||
    archiveMutation.error ||
    unarchiveMutation.error ||
    attachMutation.error ||
    detachMutation.error ||
    uploadPhotoMutation.error ||
    clearPhotoMutation.error;

  const equipmentActionError =
    equipmentQuery.error ||
    createEquipmentMutation.error ||
    updateEquipmentMutation.error ||
    deleteEquipmentMutation.error;

  const renderMemberRow = (member) => {
    const isInactive = member.accountStatus === 'INACTIVE';
    return (
      <li key={member.id}>
        <button
          type="button"
          className={`${styles.compactRow} ${styles.memberRow} ${
            isInactive ? styles.rowArchived : ''
          }`}
          aria-label={`Voir ${memberDisplayName(member)}`}
          onClick={() => openMemberModal(member.id)}
        >
          <span className={styles.rowMain}>
            <span className={styles.rowTitle}>{memberDisplayName(member)}</span>
            <span className={styles.rowMeta}>
              {accountStatusLabel(member.accountStatus)}
              {member.role === 'ADMIN' ? ' · admin' : ''}
            </span>
          </span>
        </button>
      </li>
    );
  };

  const handleMemberFormChange = (event) => {
    const { name, value } = event.target;
    setMemberForm((current) => ({ ...current, [name]: value }));
  };

  const handleUpdateMember = (event) => {
    event.preventDefault();
    if (!selectedMemberId) return;
    setMemberModalMessage('');
    updateMemberMutation.mutate({
      memberId: selectedMemberId,
      firstName: memberForm.firstName.trim() || null,
      lastName: memberForm.lastName.trim() || null,
      phone: memberForm.phone.trim() || null,
    });
  };

  const handleMemberStatusToggle = () => {
    const member = memberDetailQuery.data;
    if (!member) return;
    setMemberModalMessage('');
    if (member.accountStatus === 'INACTIVE') {
      reactivateMutation.mutate(member.id);
      return;
    }
    if (member.accountStatus !== 'ACTIVE' || member.id === currentMember?.id) return;
    const confirmed = window.confirm(
      `Attention : suspendre ce compte annulera toutes ses réservations à venir.\n\nDésactiver ${memberDisplayName(member)} ?`,
    );
    if (!confirmed) return;
    deactivateMutation.mutate(member.id);
  };

  const openBookingEdit = (booking) => {
    setEditingBookingId(booking.id);
    setBookingEditForm(bookingToFormValues(booking));
    setBookingEditError('');
    setMemberModalMessage('');
    cancelMemberBookingMutation.reset();
    rescheduleMemberBookingMutation.reset();
  };

  const handleBookingEditChange = (event) => {
    const { name, value } = event.target;
    setBookingEditForm((current) => ({ ...current, [name]: value }));
    setBookingEditError('');
    if (rescheduleMemberBookingMutation.isError) rescheduleMemberBookingMutation.reset();
  };

  const handleRescheduleMemberBooking = (event, booking) => {
    event.preventDefault();
    const startsAt = toIsoDateTime(bookingEditForm.date, bookingEditForm.start);
    const endsAt = toIsoDateTime(bookingEditForm.date, bookingEditForm.end);
    if (!startsAt || !endsAt) {
      setBookingEditError('Indiquez une date (jj/mm/aaaa) et des heures en 24 h (HH:mm).');
      return;
    }
    setBookingEditError('');
    rescheduleMemberBookingMutation.mutate({
      bookingId: booking.id,
      startsAt,
      endsAt,
      spaceId: bookingEditForm.spaceId || booking.spaceId,
    });
  };

  const handleCancelMemberBooking = (booking) => {
    const confirmed = window.confirm(
      `Annuler la réservation ${booking.spaceName ?? ''} du ${formatParisSlot(booking.startsAt, booking.endsAt)} ?`,
    );
    if (!confirmed) return;
    setMemberModalMessage('');
    setEditingBookingId(null);
    cancelMemberBookingMutation.mutate(booking.id);
  };

  const handleExportPdf = async () => {
    setExportError('');
    setExportPending(true);
    try {
      const { blob, filename } = await exportBookingsPdf();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(adminErrorMessage(error));
    } finally {
      setExportPending(false);
    }
  };

  const renderSpaceRow = (space, { archived = false } = {}) => {
    const equipmentLabels =
      space.spaceType === 'MEETING_ROOM' && (space.equipment ?? []).length > 0
        ? ` · ${(space.equipment ?? []).map((item) => item.label).join(', ')}`
        : '';

    return (
      <li key={space.id} className={`${styles.row} ${archived ? styles.rowArchived : ''}`}>
        <div className={styles.rowMain}>
          <p className={styles.rowTitle}>{space.name}</p>
          <p className={styles.rowMeta}>
            {spaceTypeLabel(space.spaceType)} · {space.capacity} place
            {space.capacity > 1 ? 's' : ''}
            {archived ? ' · archivé' : ''}
            {equipmentLabels}
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => openSpaceModal(space.id)}>
          Gérer
        </Button>
      </li>
    );
  };

  return (
    <section className={styles.page} aria-labelledby="admin-title">
      <div className={styles.titleRow}>
        <h1 id="admin-title" className={styles.title}>
          Administration
        </h1>
        <Button type="button" variant="secondary" onClick={handleExportPdf} disabled={exportPending}>
          {exportPending ? 'Export…' : 'Exporter les réservations (PDF)'}
        </Button>
      </div>
      {exportError && (
        <p role="alert" className={styles.kpiError}>
          {exportError}
        </p>
      )}

      <section className={styles.kpiRow} aria-label="Tableau de bord">
        <article className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Réservations du jour</p>
          <p className={styles.kpiValue}>
            {dashboardQuery.isPending ? '…' : (dashboardQuery.data?.todayBookingsCount ?? '—')}
          </p>
          {dashboardQuery.isError && (
            <p role="alert" className={styles.kpiError}>
              {adminErrorMessage(dashboardQuery.error)}
            </p>
          )}
        </article>

        <article className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Taux d&apos;occupation de la semaine</p>
          <p className={styles.kpiValue}>
            {dashboardQuery.isPending ? '…' : `${occupancyLabel} %`}
          </p>
          <div
            className={styles.kpiBar}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={dashboardQuery.isPending ? 0 : occupancyPercent}
            aria-label="Taux d'occupation de la semaine"
          >
            <span
              className={styles.kpiBarFill}
              style={{ width: `${Math.min(100, Math.max(0, occupancyPercent))}%` }}
            />
          </div>
        </article>

        <article className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Inscriptions à valider</p>
          <p className={styles.kpiValue}>{pendingQuery.isPending ? '…' : pendingCount}</p>
        </article>
      </section>

      <div className={styles.mainGrid}>
        <div className={styles.mainColumn}>
      <section className={styles.section} aria-labelledby="equipment-title">
        <h2 id="equipment-title" className={styles.sectionTitle}>
          Équipements
        </h2>

        {equipmentActionError && (
          <p role="alert" className={styles.alert}>
            {adminErrorMessage(equipmentActionError)}
          </p>
        )}
        {equipmentMessage && (
          <p role="status" className={styles.status}>
            {equipmentMessage}
          </p>
        )}

        <form
          className={styles.form}
          onSubmit={handleCreateEquipment}
          aria-label="Créer un équipement"
        >
          <TextField
            label="Libellé"
            name="equipmentLabel"
            value={equipmentLabel}
            onChange={(event) => setEquipmentLabel(event.target.value)}
            placeholder="ex. Vidéoprojecteur"
            required
          />
          <div className={styles.formActions}>
            <Button type="submit" disabled={createEquipmentMutation.isPending}>
              {createEquipmentMutation.isPending ? 'Création…' : 'Créer'}
            </Button>
          </div>
        </form>

        {equipmentQuery.isPending && <p className={styles.muted}>Chargement des équipements…</p>}

        {equipmentQuery.isSuccess && equipmentList.length === 0 && (
          <p className={styles.muted}>Aucun équipement dans le catalogue.</p>
        )}

        {equipmentQuery.isSuccess && equipmentList.length > 0 && (
          <ul className={styles.list}>
            {equipmentList.map((item) => (
              <li key={item.id} className={styles.row}>
                {editingEquipmentId === item.id ? (
                  <form className={styles.inlineForm} onSubmit={handleRenameEquipment}>
                    <TextField
                      label="Nouveau libellé"
                      name="editingLabel"
                      value={editingLabel}
                      onChange={(event) => setEditingLabel(event.target.value)}
                      required
                    />
                    <div className={styles.rowActions}>
                      <Button type="submit" disabled={updateEquipmentMutation.isPending}>
                        Enregistrer
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditingEquipmentId(null);
                          setEditingLabel('');
                        }}
                      >
                        Annuler
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className={styles.rowMain}>
                      <p className={styles.rowTitle}>{item.label}</p>
                    </div>
                    <div className={styles.rowActions}>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEquipmentMessage('');
                          setEditingEquipmentId(item.id);
                          setEditingLabel(item.label);
                        }}
                      >
                        Renommer
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEquipmentMessage('');
                          deleteEquipmentMutation.mutate(item.id);
                        }}
                        disabled={deleteEquipmentMutation.isPending}
                      >
                        Supprimer
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="spaces-title">
        <h2 id="spaces-title" className={styles.sectionTitle}>
          Espaces
        </h2>

        {(spacesQuery.error || createSpaceMutation.error) && (
          <p role="alert" className={styles.alert}>
            {adminErrorMessage(spacesQuery.error || createSpaceMutation.error)}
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

        {spacesQuery.isSuccess && (
          <>
            <h3 className={styles.listTitle}>Visibles sur le plan ({activeSpaces.length})</h3>
            {activeSpaces.length === 0 ? (
              <p className={styles.muted}>Aucun espace actif.</p>
            ) : (
              <ul className={styles.list}>{activeSpaces.map((space) => renderSpaceRow(space))}</ul>
            )}

            <h3 className={styles.listTitle}>Archivés ({archivedSpaces.length})</h3>
            {archivedSpaces.length === 0 ? (
              <p className={styles.muted}>Aucun espace archivé.</p>
            ) : (
              <ul className={styles.list}>
                {archivedSpaces.map((space) => renderSpaceRow(space, { archived: true }))}
              </ul>
            )}
          </>
        )}
      </section>
        </div>

        <aside className={styles.membersColumn} aria-label="Membres">
          <section className={styles.section} aria-labelledby="members-title">
            <h2 id="members-title" className={styles.sectionTitle}>
              Membres
            </h2>

            {(pendingQuery.isError || approveMutation.isError) && (
              <p role="alert" className={styles.alert}>
                {adminErrorMessage(pendingQuery.error || approveMutation.error)}
              </p>
            )}
            {approveMessage && (
              <p role="status" className={styles.status}>
                {approveMessage}
              </p>
            )}

            <details className={styles.fold} open>
              <summary className={styles.foldSummary} id="pending-title">
                à valider ({pendingQuery.isPending ? '…' : pendingCount})
              </summary>
              <section aria-labelledby="pending-title">
                {pendingQuery.isPending && <p className={styles.muted}>Chargement…</p>}
                {pendingQuery.isSuccess && pendingQuery.data.length === 0 && (
                  <p className={styles.muted}>Aucune inscription en attente.</p>
                )}
                {pendingQuery.isSuccess && pendingQuery.data.length > 0 && (
                  <ul className={styles.compactList}>
                    {pendingQuery.data.map((member) => (
                      <li key={member.id} className={styles.compactRow}>
                        <button
                          type="button"
                          className={styles.memberNameButton}
                          aria-label={`Voir ${memberDisplayName(member)}`}
                          onClick={() => openMemberModal(member.id)}
                        >
                          <span className={styles.rowTitle}>{memberDisplayName(member)}</span>
                          <span className={styles.rowMeta}>{member.email}</span>
                        </button>
                        <Button
                          type="button"
                          onClick={() => {
                            setApproveMessage('');
                            approveMutation.mutate(member.id);
                          }}
                          disabled={approveMutation.isPending}
                        >
                          Valider
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </details>

            {(membersQuery.isError || memberStatusError) && (
              <p role="alert" className={styles.alert}>
                {adminErrorMessage(membersQuery.error || memberStatusError)}
              </p>
            )}
            <details className={styles.fold} open>
              <summary className={styles.foldSummary} id="managed-members-title">
                liste ({membersQuery.isPending ? '…' : activeMembers.length})
              </summary>
              <section aria-labelledby="managed-members-title">
                {membersQuery.isPending && <p className={styles.muted}>Chargement…</p>}
                {membersQuery.isSuccess && activeMembers.length === 0 && (
                  <p className={styles.muted}>Aucun membre actif pour le moment.</p>
                )}
                {membersQuery.isSuccess && activeMembers.length > 0 && (
                  <ul className={styles.compactList}>{activeMembers.map(renderMemberRow)}</ul>
                )}
              </section>
            </details>

            <details className={styles.fold}>
              <summary className={styles.foldSummary} id="inactive-members-title">
                inactifs ({membersQuery.isPending ? '…' : inactiveMembers.length})
              </summary>
              <section aria-labelledby="inactive-members-title">
                {membersQuery.isPending && <p className={styles.muted}>Chargement…</p>}
                {membersQuery.isSuccess && inactiveMembers.length === 0 && (
                  <p className={styles.muted}>Aucun compte inactif.</p>
                )}
                {membersQuery.isSuccess && inactiveMembers.length > 0 && (
                  <ul className={styles.compactList}>{inactiveMembers.map(renderMemberRow)}</ul>
                )}
              </section>
            </details>
          </section>
        </aside>
      </div>

      {selectedMemberId && (
        <div className={styles.modalRoot}>
          <button
            type="button"
            className={styles.modalBackdrop}
            aria-label="Fermer"
            onClick={closeMemberModal}
          />
          <div
            className={`${styles.modal} ${styles.memberModal}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={memberModalTitleId}
          >
            <header className={styles.modalHeader}>
              <div>
                <h2 id={memberModalTitleId} className={styles.modalTitle}>
                  {selectedMember ? memberDisplayName(selectedMember) : 'Membre'}
                </h2>
                {selectedMember && (
                  <p className={styles.rowMeta}>
                    {selectedMember.email} · {accountStatusLabel(selectedMember.accountStatus)}
                    {selectedMember.role === 'ADMIN' ? ' · admin' : ''}
                  </p>
                )}
              </div>
              <Button type="button" variant="secondary" onClick={closeMemberModal}>
                Fermer
              </Button>
            </header>

            {memberDetailQuery.isPending && <p className={styles.muted}>Chargement…</p>}
            {memberActionError && (
              <p role="alert" className={styles.alert}>
                {adminErrorMessage(memberActionError)}
              </p>
            )}
            {memberModalMessage && (
              <p role="status" className={styles.status}>
                {memberModalMessage}
              </p>
            )}

            {selectedMember && (
              <>
                <form
                  className={styles.modalBlock}
                  onSubmit={handleUpdateMember}
                  aria-label="Modifier le membre"
                >
                  <h3 className={styles.listTitle}>Informations</h3>
                  <TextField
                    label="Prénom"
                    name="firstName"
                    value={memberForm.firstName}
                    onChange={handleMemberFormChange}
                  />
                  <TextField
                    label="Nom"
                    name="lastName"
                    value={memberForm.lastName}
                    onChange={handleMemberFormChange}
                  />
                  <TextField
                    label="Téléphone"
                    name="phone"
                    value={memberForm.phone}
                    onChange={handleMemberFormChange}
                  />
                  <div className={styles.formActions}>
                    <Button type="submit" disabled={updateMemberMutation.isPending}>
                      {updateMemberMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
                    </Button>
                  </div>
                </form>

                <div className={styles.modalBlock}>
                  <h3 className={styles.listTitle}>Photo</h3>
                  {selectedMember.photoUrl ? (
                    <>
                      <img
                        className={styles.memberPhoto}
                        src={selectedMember.photoUrl}
                        alt={`Photo de ${memberDisplayName(selectedMember)}`}
                      />
                      <div className={styles.photoActions}>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={clearMemberPhotoMutation.isPending}
                          onClick={() => {
                            setMemberModalMessage('');
                            clearMemberPhotoMutation.mutate(selectedMember.id);
                          }}
                        >
                          {clearMemberPhotoMutation.isPending
                            ? 'Suppression…'
                            : 'Supprimer la photo'}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className={styles.muted}>Aucune photo pour le moment.</p>
                  )}
                </div>

                {(selectedMember.accountStatus === 'ACTIVE' ||
                  selectedMember.accountStatus === 'INACTIVE') && (
                  <div className={styles.modalBlock}>
                    <h3 className={styles.listTitle}>Compte</h3>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={
                        deactivateMutation.isPending ||
                        reactivateMutation.isPending ||
                        (selectedMember.accountStatus === 'ACTIVE' &&
                          selectedMember.id === currentMember?.id)
                      }
                      onClick={handleMemberStatusToggle}
                    >
                      {selectedMember.accountStatus === 'INACTIVE'
                        ? 'Réactiver le compte'
                        : selectedMember.id === currentMember?.id
                          ? 'Votre compte'
                          : 'Désactiver le compte'}
                    </Button>
                  </div>
                )}

                <div className={styles.modalBlock}>
                  <h3 className={styles.listTitle}>Réservations à venir</h3>
                  {memberBookingsQuery.isPending && <p className={styles.muted}>Chargement…</p>}
                  {(cancelMemberBookingMutation.isError ||
                    rescheduleMemberBookingMutation.isError) && (
                    <p role="alert" className={styles.alert}>
                      {bookErrorMessage(
                        cancelMemberBookingMutation.error || rescheduleMemberBookingMutation.error,
                      )}
                    </p>
                  )}
                  {memberBookingsQuery.isSuccess && upcomingMemberBookings.length === 0 && (
                    <p className={styles.muted}>Aucune réservation à venir.</p>
                  )}
                  {upcomingMemberBookings.length > 0 && (
                    <ul className={styles.bookingList}>
                      {upcomingMemberBookings.map((booking) => {
                        const locked = isModificationLocked(booking);
                        const isEditing = editingBookingId === booking.id;
                        const spaceOptions = (spacesQuery.data ?? []).filter(
                          (space) => !space.isArchived || space.id === booking.spaceId,
                        );
                        return (
                          <li key={booking.id} className={styles.bookingRow}>
                            <p className={styles.rowTitle}>
                              {booking.spaceName ?? 'Espace'}
                              {booking.title ? ` · ${booking.title}` : ''}
                            </p>
                            <p className={styles.rowMeta}>
                              {formatParisSlot(booking.startsAt, booking.endsAt)} ·{' '}
                              {bookingStatusLabel(booking)}
                            </p>
                            {locked && (
                              <p className={styles.muted}>Modification fermée (&lt; 1 h)</p>
                            )}
                            {isEditing && (
                              <form
                                className={styles.bookingEditForm}
                                aria-label={`Modifier la réservation ${booking.spaceName ?? ''}`.trim()}
                                onSubmit={(event) => handleRescheduleMemberBooking(event, booking)}
                              >
                                <label className={styles.bookingField}>
                                  Espace
                                  <select
                                    name="spaceId"
                                    value={bookingEditForm.spaceId}
                                    onChange={handleBookingEditChange}
                                  >
                                    {spaceOptions.map((space) => (
                                      <option key={space.id} value={space.id}>
                                        {space.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <PickerTextField
                                  kind="date"
                                  label="Date"
                                  name="date"
                                  value={bookingEditForm.date}
                                  onChange={handleBookingEditChange}
                                  required
                                />
                                <PickerTextField
                                  kind="time"
                                  label="Début"
                                  name="start"
                                  value={bookingEditForm.start}
                                  onChange={handleBookingEditChange}
                                  required
                                />
                                <PickerTextField
                                  kind="time"
                                  label="Fin"
                                  name="end"
                                  value={bookingEditForm.end}
                                  onChange={handleBookingEditChange}
                                  required
                                />
                                {bookingEditError && (
                                  <p role="alert" className={styles.alert}>
                                    {bookingEditError}
                                  </p>
                                )}
                                <div className={styles.rowActions}>
                                  <Button
                                    type="submit"
                                    disabled={rescheduleMemberBookingMutation.isPending}
                                  >
                                    {rescheduleMemberBookingMutation.isPending
                                      ? 'Enregistrement…'
                                      : 'Enregistrer'}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => {
                                      setEditingBookingId(null);
                                      setBookingEditError('');
                                    }}
                                  >
                                    Fermer
                                  </Button>
                                </div>
                              </form>
                            )}
                            {!locked && !isEditing && (
                              <div className={styles.rowActions}>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  disabled={
                                    cancelMemberBookingMutation.isPending ||
                                    rescheduleMemberBookingMutation.isPending
                                  }
                                  onClick={() => openBookingEdit(booking)}
                                >
                                  Modifier
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  disabled={
                                    cancelMemberBookingMutation.isPending ||
                                    rescheduleMemberBookingMutation.isPending
                                  }
                                  onClick={() => handleCancelMemberBooking(booking)}
                                >
                                  {cancelMemberBookingMutation.isPending &&
                                  cancelMemberBookingMutation.variables === booking.id
                                    ? 'Annulation…'
                                    : 'Annuler'}
                                </Button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className={styles.modalBlock}>
                  <h3 className={styles.listTitle}>Réservations passées</h3>
                  {memberBookingsQuery.isSuccess && pastMemberBookings.length === 0 && (
                    <p className={styles.muted}>Aucune réservation passée.</p>
                  )}
                  {pastMemberBookings.length > 0 && (
                    <ul className={styles.bookingList}>
                      {pastMemberBookings.map((booking) => (
                        <li key={booking.id} className={styles.bookingRow}>
                          <p className={styles.rowTitle}>
                            {booking.spaceName ?? 'Espace'}
                            {booking.title ? ` · ${booking.title}` : ''}
                          </p>
                          <p className={styles.rowMeta}>
                            {formatParisSlot(booking.startsAt, booking.endsAt)} ·{' '}
                            {bookingStatusLabel(booking)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {selectedSpace && (
        <div className={styles.modalRoot}>
          <button
            type="button"
            className={styles.modalBackdrop}
            aria-label="Fermer"
            onClick={closeSpaceModal}
          />
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
          >
            <header className={styles.modalHeader}>
              <div>
                <h2 id={modalTitleId} className={styles.modalTitle}>
                  {selectedSpace.name}
                </h2>
                <p className={styles.rowMeta}>
                  {spaceTypeLabel(selectedSpace.spaceType)} · {selectedSpace.capacity} place
                  {selectedSpace.capacity > 1 ? 's' : ''}
                  {selectedSpace.isArchived ? ' · archivé' : ' · visible'}
                </p>
              </div>
              <Button type="button" variant="secondary" onClick={closeSpaceModal}>
                Fermer
              </Button>
            </header>

            {spaceActionError && (
              <p role="alert" className={styles.alert}>
                {adminErrorMessage(spaceActionError)}
              </p>
            )}
            {modalMessage && (
              <p role="status" className={styles.status}>
                {modalMessage}
              </p>
            )}

            <form
              className={styles.modalBlock}
              onSubmit={handleUpdateSpace}
              aria-label="Modifier l’espace"
            >
              <h3 className={styles.listTitle}>Informations</h3>
              <TextField
                label="Nom"
                name="name"
                value={editSpaceForm.name}
                onChange={handleEditSpaceChange}
                required
              />
              <p className={styles.rowMeta}>
                Type : {spaceTypeLabel(selectedSpace.spaceType)} (non modifiable)
              </p>
              {selectedSpace.spaceType === 'MEETING_ROOM' ? (
                <TextField
                  label="Capacité"
                  name="capacity"
                  type="number"
                  min="1"
                  value={editSpaceForm.capacity}
                  onChange={handleEditSpaceChange}
                  required
                />
              ) : (
                <p className={styles.muted}>Capacité fixe : 1 place</p>
              )}
              <div className={styles.formActions}>
                <Button type="submit" disabled={updateSpaceMutation.isPending}>
                  {updateSpaceMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </form>

            <div className={styles.modalBlock}>
              <h3 className={styles.listTitle}>Photo</h3>
              {selectedSpace.photoUrl ? (
                <img
                  className={styles.spacePhoto}
                  src={selectedSpace.photoUrl}
                  alt={`Photo de ${selectedSpace.name}`}
                />
              ) : (
                <p className={styles.muted}>Aucune photo pour le moment.</p>
              )}
              <div className={styles.photoActions}>
                <label className={styles.fileButton}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    disabled={uploadPhotoMutation.isPending || clearPhotoMutation.isPending}
                  />
                  {uploadPhotoMutation.isPending ? 'Envoi…' : 'Choisir une photo'}
                </label>
                {selectedSpace.photoUrl && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={uploadPhotoMutation.isPending || clearPhotoMutation.isPending}
                    onClick={() => {
                      setModalMessage('');
                      clearPhotoMutation.mutate(selectedSpace.id);
                    }}
                  >
                    {clearPhotoMutation.isPending ? 'Suppression…' : 'Supprimer'}
                  </Button>
                )}
              </div>
              <p className={styles.muted}>JPEG, PNG ou WebP — 5 Mo max.</p>
            </div>

            <div className={styles.modalBlock}>
              <h3 className={styles.listTitle}>Statut</h3>
              {selectedSpace.isArchived ? (
                <Button
                  type="button"
                  onClick={() => {
                    setModalMessage('');
                    unarchiveMutation.mutate(selectedSpace.id);
                  }}
                  disabled={unarchiveMutation.isPending}
                >
                  Remettre visible
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setModalMessage('');
                    archiveMutation.mutate(selectedSpace.id);
                  }}
                  disabled={archiveMutation.isPending}
                >
                  Archiver
                </Button>
              )}
            </div>

            {selectedSpace.spaceType === 'MEETING_ROOM' ? (
              <>
                <div className={styles.modalBlock}>
                  <h3 className={styles.listTitle}>Équipements attachés</h3>
                  {(selectedSpace.equipment ?? []).length === 0 ? (
                    <p className={styles.muted}>Aucun équipement sur cette salle.</p>
                  ) : (
                    <ul className={styles.tagList}>
                      {selectedSpace.equipment.map((item) => (
                        <li key={item.id} className={styles.tag}>
                          <span>{item.label}</span>
                          <button
                            type="button"
                            className={styles.tagRemove}
                            aria-label={`Détacher ${item.label}`}
                            onClick={() => {
                              setModalMessage('');
                              detachMutation.mutate({
                                spaceId: selectedSpace.id,
                                equipmentId: item.id,
                              });
                            }}
                            disabled={detachMutation.isPending}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {!selectedSpace.isArchived && (
                  <form
                    className={styles.modalBlock}
                    onSubmit={handleAttach}
                    aria-label="Attacher un équipement"
                  >
                    <h3 className={styles.listTitle}>Attacher un équipement</h3>
                    {availableEquipmentForAttach.length === 0 ? (
                      <p className={styles.muted}>Tous les équipements sont déjà attachés.</p>
                    ) : (
                      <div className={styles.attachRow}>
                        <select
                          id="modal-attach-equipment"
                          aria-label="Équipement à attacher"
                          value={attachEquipmentId}
                          onChange={(event) => setAttachEquipmentId(event.target.value)}
                          required
                        >
                          <option value="">Choisir…</option>
                          {availableEquipmentForAttach.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="submit"
                          disabled={attachMutation.isPending || !attachEquipmentId}
                        >
                          {attachMutation.isPending ? 'Attachement…' : 'Attacher'}
                        </Button>
                      </div>
                    )}
                  </form>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
