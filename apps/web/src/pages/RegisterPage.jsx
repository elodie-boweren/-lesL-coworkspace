import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import Logo from '../components/ui/Logo.jsx';
import TextField from '../components/ui/TextField.jsx';
import { registerErrorMessage } from '../features/identity/errorMessages.js';
import { registerMember } from '../features/identity/identityApi.js';
import { PASSWORD_MIN_LENGTH, validateRegistration } from '../features/identity/validation.js';
import styles from './AuthCard.module.css';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  passwordConfirmation: '',
};

export default function RegisterPage() {
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  const mutation = useMutation({ mutationFn: registerMember });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateRegistration(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length === 0) {
      mutation.mutate({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
      });
    }
  };

  if (mutation.isSuccess) {
    return (
      <section className={`${styles.card} ${styles.wide}`} aria-labelledby="register-title">
        <h1 id="register-title" className={styles.title}>
          Inscription enregistrée
        </h1>
        <p role="status" className={styles.success}>
          Un email de validation a été envoyé à <strong>{values.email.trim()}</strong>. Cliquez sur
          le lien qu’il contient, puis un administrateur validera votre compte.
        </p>
        <Link to="/connexion" className={styles.switchLink}>
          Retour à la connexion
        </Link>
      </section>
    );
  }

  return (
    <section className={`${styles.card} ${styles.wide}`} aria-labelledby="register-title">
      <h1 id="register-title" className={styles.title}>
        <Logo size="lg" />
        <span className="sr-only"> — inscription</span>
      </h1>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {mutation.isError && (
          <p role="alert" className={styles.alert}>
            {registerErrorMessage(mutation.error)}
          </p>
        )}

        <div className={styles.row}>
          <TextField
            label="prénom"
            name="firstName"
            autoComplete="given-name"
            placeholder="Camille"
            value={values.firstName}
            onChange={handleChange}
            error={errors.firstName}
          />
          <TextField
            label="nom"
            name="lastName"
            autoComplete="family-name"
            placeholder="Durand"
            value={values.lastName}
            onChange={handleChange}
            error={errors.lastName}
          />
        </div>
        <TextField
          label="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="exemple@email.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
        />
        <TextField
          label="téléphone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="06 00 00 00 00"
          value={values.phone}
          onChange={handleChange}
          error={errors.phone}
        />
        <div className={styles.row}>
          <TextField
            label="mot de passe"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder={`${PASSWORD_MIN_LENGTH} caractères min.`}
            value={values.password}
            onChange={handleChange}
            error={errors.password}
          />
          <TextField
            label="confirmer"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••••••"
            value={values.passwordConfirmation}
            onChange={handleChange}
            error={errors.passwordConfirmation}
          />
        </div>

        <div className={styles.actions}>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Inscription…' : 'Créer mon compte'}
          </Button>
        </div>

        <p className={styles.note}>
          Un email de validation vous sera envoyé, puis un administrateur validera votre compte.
        </p>
      </form>

      <Link to="/connexion" className={styles.switchLink}>
        Déjà un compte ? Se connecter
      </Link>
    </section>
  );
}
