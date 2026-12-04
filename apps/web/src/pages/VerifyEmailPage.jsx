import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyEmailErrorMessage } from '../features/identity/errorMessages.js';
import { verifyEmail } from '../features/identity/identityApi.js';
import styles from './AuthCard.module.css';

/**
 * Landing page of the link sent by email after registration:
 * /verify-email?token=… (the URL is built by the API, see registerMember.js).
 */
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const mutation = useMutation({ mutationFn: verifyEmail });
  const { mutate } = mutation;

  // The token is single-use: send it only once, even when React runs effects twice (StrictMode).
  const sent = useRef(false);
  useEffect(() => {
    if (token && !sent.current) {
      sent.current = true;
      mutate(token);
    }
  }, [token, mutate]);

  let content;
  if (!token) {
    content = (
      <p role="alert" className={styles.alert}>
        Ce lien est incomplet. Ouvrez le lien reçu par email ou copiez-le en entier.
      </p>
    );
  } else if (mutation.isSuccess) {
    content = (
      <p role="status" className={styles.success}>
        {mutation.data?.message ??
          'Adresse email confirmée. Un administrateur doit maintenant valider votre compte.'}
      </p>
    );
  } else if (mutation.isError) {
    content = (
      <p role="alert" className={styles.alert}>
        {verifyEmailErrorMessage(mutation.error)}
      </p>
    );
  } else {
    content = <p role="status">Confirmation de votre adresse email…</p>;
  }

  return (
    <section className={styles.card} aria-labelledby="verify-title">
      <h1 id="verify-title" className={styles.title}>
        Confirmation de l’email
      </h1>
      {content}
      <Link to="/connexion" className={styles.switchLink}>
        Aller à la connexion
      </Link>
    </section>
  );
}
