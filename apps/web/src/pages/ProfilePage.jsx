import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../features/identity/authContext.js';
import { updateProfileErrorMessage } from '../features/identity/errorMessages.js';
import { fetchCurrentMember, updateProfile } from '../features/identity/identityApi.js';
import { validateProfile } from '../features/identity/validation.js';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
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
      });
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

      <form className={styles.form} onSubmit={handleSubmit} noValidate aria-label="Modifier le profil">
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
