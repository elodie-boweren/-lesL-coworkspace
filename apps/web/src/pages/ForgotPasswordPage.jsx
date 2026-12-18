import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { requestPasswordResetErrorMessage } from '../features/identity/errorMessages.js';
import { requestPasswordReset } from '../features/identity/identityApi.js';
import { validateForgotPassword } from '../features/identity/validation.js';
import styles from './AuthCard.module.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const mutation = useMutation({ mutationFn: requestPasswordReset });

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateForgotPassword({ email });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length === 0) {
      mutation.mutate({ email: email.trim() });
    }
  };

  if (mutation.isSuccess) {
    return (
      <section className={styles.card} aria-labelledby="forgot-title">
        <h1 id="forgot-title" className={styles.title}>
          Vérifiez vos e-mails
        </h1>
        <p role="status" className={styles.success}>
          {mutation.data?.message ??
            'Si un compte existe pour cette adresse, un e-mail de réinitialisation a été envoyé.'}
        </p>
        <Link to="/connexion" className={styles.switchLink}>
          Retour à la connexion
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="forgot-title">
      <h1 id="forgot-title" className={styles.title}>
        Mot de passe oublié
      </h1>
      <p className={styles.note}>
        Indiquez l’e-mail de votre compte. Nous vous enverrons un lien pour choisir un nouveau mot
        de passe.
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {mutation.isError && (
          <p role="alert" className={styles.alert}>
            {requestPasswordResetErrorMessage(mutation.error)}
          </p>
        )}

        <TextField
          label="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="exemple@email.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />

        <div className={styles.actions}>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Envoi…' : 'Envoyer le lien'}
          </Button>
        </div>
      </form>

      <Link to="/connexion" className={styles.switchLink}>
        Retour à la connexion
      </Link>
    </section>
  );
}
