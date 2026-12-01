import styles from './PagePlaceholder.module.css';

/** Temporary content for screens that are planned but not built yet. */
export default function PagePlaceholder({ title, plannedFor, wireframe }) {
  return (
    <section className={styles.card}>
      <h1>{title}</h1>
      <p className={styles.text}>
        Écran prévu pour {plannedFor}. Maquette : <code>docs/wireframes/{wireframe}</code>
      </p>
    </section>
  );
}
