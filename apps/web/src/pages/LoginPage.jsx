import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import Logo from '../components/ui/Logo.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../features/identity/authContext.js';
import { logInErrorMessage } from '../features/identity/errorMessages.js';
import { logIn } from '../features/identity/identityApi.js';
import { validateLogIn } from '../features/identity/validation.js';
import styles from './AuthCard.module.css';

export default function LoginPage() {
  const { signIn } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});

  // Once signed in, AuthLayout redirects to the page that was requested.
  const mutation = useMutation({ mutationFn: logIn, onSuccess: signIn });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateLogIn(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length === 0) {
      mutation.mutate({ email: values.email.trim(), password: values.password });
    }
  };

  return (
    <section className={styles.card} aria-labelledby="login-title">
      <h1 id="login-title" className={styles.title}>
        <Logo size="lg" />
        <span className="sr-only"> — connexion</span>
      </h1>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {mutation.isError && (
          <p role="alert" className={styles.alert}>
            {logInErrorMessage(mutation.error)}
          </p>
        )}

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
          label="mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />

        <Link to="/mot-de-passe-oublie" className={styles.forgotLink}>
          Mot de passe oublié ?
        </Link>

        <div className={styles.actions}>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Connexion…' : 'Se connecter'}
          </Button>
        </div>
      </form>

      <Link to="/inscription" className={styles.switchLink}>
        Pas de compte ? S’inscrire
      </Link>
    </section>
  );
}
