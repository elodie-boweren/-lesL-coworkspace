import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../features/identity/authContext.js';
import {
  updateProfileErrorMessage,
  updateProfilePhotoErrorMessage,
} from '../features/identity/errorMessages.js';
import {
  fetchCurrentMember,
  updateProfile,
  uploadProfilePhoto,
} from '../features/identity/identityApi.js';
import { validateProfile } from '../features/identity/validation.js';
import styles from './ProfilePage.module.css';

function profileInitials(member) {
  const fromName = [member?.firstName, member?.lastName]
    .filter(Boolean)
    .map((part) => part.trim()[0])
    .join('');
  return (fromName || member?.email?.[0] || '?').toUpperCase();
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const { member, updateMember } = useAuth();
  const [values, setValues] = useState({
    firstName: member?.firstName ?? '',
    lastName: member?.lastName ?? '',
    phone: member?.phone ?? '',
  });
  const [errors, setErrors] = useState({});
  const isDeactivated = member?.accountStatus === 'INACTIVE';

  const profileQuery = useQuery({
    queryKey: ['auth', 'me', 'profile'],
    queryFn: () => fetchCurrentMember(),
  });

  useEffect(() => {
    if (!profileQuery.data) return;
    updateMember({
      accountStatus: profileQuery.data.accountStatus,
      firstName: profileQuery.data.firstName,
      lastName: profileQuery.data.lastName,
      phone: profileQuery.data.phone,
      photoUrl: profileQuery.data.photoUrl ?? null,
    });
    setValues({
      firstName: profileQuery.data.firstName ?? '',
      lastName: profileQuery.data.lastName ?? '',
      phone: profileQuery.data.phone ?? '',
    });
  }, [profileQuery.data, updateMember]);

  const mutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (profile) => {
      updateMember({
        accountStatus: profile.accountStatus,
        firstName: profile.firstName,
        lastName: profile.lastName,
        phone: profile.phone,
        photoUrl: profile.photoUrl ?? null,
      });
    },
  });

  const photoMutation = useMutation({
    mutationFn: uploadProfilePhoto,
    onSuccess: (profile) => {
      updateMember({ photoUrl: profile.photoUrl ?? null });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me', 'profile'] });
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (mutation.isSuccess || mutation.isError) mutation.reset();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateProfile(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    mutation.mutate({
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim() || null,
    });
  };

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || isDeactivated) return;
    photoMutation.mutate(file);
  };

  const photoUrl = profileQuery.data?.photoUrl ?? member?.photoUrl ?? null;
  const photoActionLabel = photoUrl ? 'Changer la photo' : 'Choisir une photo';

  return (
    <section className={styles.page} aria-labelledby="profile-title">
      <header className={styles.header}>
        <h1 id="profile-title" className={styles.title}>
          Mon profil
        </h1>
        <p className={styles.subtitle}>
          Mettez à jour vos informations affichées dans l’espace membre.
        </p>
      </header>

      {isDeactivated && (
        <p role="status" className={styles.deactivatedBanner}>
          Compte désactivé — vous ne pouvez plus réserver. Contactez un administrateur pour
          réactiver l’accès.
        </p>
      )}

      <div className={styles.photoBlock}>
        {photoUrl ? (
          <img className={styles.photo} src={photoUrl} alt="Photo de profil" />
        ) : (
          <div className={styles.photoPlaceholder} aria-hidden="true">
            {profileInitials(member)}
          </div>
        )}
        <div className={styles.photoActions}>
          <label className={styles.fileButton}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              disabled={photoMutation.isPending || isDeactivated}
            />
            {photoMutation.isPending ? 'Envoi…' : photoActionLabel}
          </label>
          <p className={styles.photoHint}>JPEG, PNG ou WebP — 5 Mo max.</p>
        </div>
        {photoMutation.isSuccess && (
          <p role="status" className={styles.success}>
            Photo enregistrée.
          </p>
        )}
        {photoMutation.isError && (
          <p role="alert" className={styles.alert}>
            {updateProfilePhotoErrorMessage(photoMutation.error)}
          </p>
        )}
      </div>

      <form
        className={styles.form}
        onSubmit={handleSubmit}
        noValidate
        aria-label="Modifier le profil"
      >
        {mutation.isSuccess && (
          <p role="status" className={styles.success}>
            Profil enregistré.
          </p>
        )}
        {mutation.isError && (
          <p role="alert" className={styles.alert}>
            {updateProfileErrorMessage(mutation.error)}
          </p>
        )}

        <TextField
          label="email"
          name="email"
          type="email"
          value={member?.email ?? ''}
          readOnly
          disabled
        />
        <div className={styles.row}>
          <TextField
            label="prénom"
            name="firstName"
            autoComplete="given-name"
            value={values.firstName}
            onChange={handleChange}
            error={errors.firstName}
            required
            disabled={isDeactivated}
          />
          <TextField
            label="nom"
            name="lastName"
            autoComplete="family-name"
            value={values.lastName}
            onChange={handleChange}
            error={errors.lastName}
            required
            disabled={isDeactivated}
          />
        </div>
        <TextField
          label="téléphone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="06 12 34 56 78"
          value={values.phone}
          onChange={handleChange}
          error={errors.phone}
          disabled={isDeactivated}
        />

        <div className={styles.actions}>
          <Button type="submit" disabled={mutation.isPending || isDeactivated}>
            {mutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </section>
  );
}
