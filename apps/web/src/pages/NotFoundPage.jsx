import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section>
      <h1>Page introuvable</h1>
      <p>
        <Link to="/">Retour à l&apos;accueil</Link>
      </p>
    </section>
  );
}
