import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../features/identity/authContext.js';
import { resetPasswordErrorMessage } from '../features/identity/errorMessages.js';
import { resetPassword } from '../features/identity/identityApi.js';
import { PASSWORD_MIN_LENGTH, validateResetPassword } from '../features/identity/validation.js';
import styles from './AuthCard.module.css';

export default function ResetPasswordPage() {
  const { signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [values, setValues] = useState({ password: '', passwordConfirmation: '' });
  const [errors, setErrors] = useState({});

  // Drop any existing session so "retour à la connexion" cannot skip the login form.
  const signedOut = useRef(false);
  useEffect(() => {
    if (!signedOut.current) {
      signedOut.current = true;
      signOut();
    }
  }, [signOut]);

  const mutation = useMutation({
    mutationFn: ({ password }) => resetPassword({ token, password }),
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateResetPassword(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length === 0) {
      mutation.mutate({ password: values.password });
    }
  };

  if (!token) {
    return (
      <section className={styles.card} aria-labelledby="reset-title">
        <h1 id="reset-title" className={styles.title}>
          Lien incomplet
        </h1>
        <p role="alert" className={styles.alert}>
          Ce lien est incomplet. Ouvrez le lien reçu par e-mail ou copiez-le en entier.
        </p>
        <Link to="/mot-de-passe-oublie" className={styles.switchLink}>
          Demander un nouveau lien
        </Link>
      </section>
    );
  }

  if (mutation.isSuccess) {
    return (
      <section className={styles.card} aria-labelledby="reset-title">
        <h1 id="reset-title" className={styles.title}>
          Mot de passe mis à jour
        </h1>
        <p role="status" className={styles.success}>
          {mutation.data?.message ?? 'Mot de passe mis à jour. Vous pouvez vous connecter.'}
        </p>
        <Link to="/connexion" className={styles.switchLink}>
          Aller à la connexion
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="reset-title">
      <h1 id="reset-title" className={styles.title}>
        Nouveau mot de passe
      </h1>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {mutation.isError && (
          <p role="alert" className={styles.alert}>
            {resetPasswordErrorMessage(mutation.error)}
          </p>
        )}

        <TextField
          label="nouveau mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder={`Au moins ${PASSWORD_MIN_LENGTH} caractères`}
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />
        <TextField
          label="confirmation"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••••••"
          value={values.passwordConfirmation}
          onChange={handleChange}
          error={errors.passwordConfirmation}
        />

        <div className={styles.actions}>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </form>

      <Link to="/connexion" className={styles.switchLink}>
        Retour à la connexion
      </Link>
    </section>
  );
}
