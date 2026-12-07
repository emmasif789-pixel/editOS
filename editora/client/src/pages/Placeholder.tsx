import type { RouteDef } from '../lib/routes';
import styles from './page.module.css';

/** Honest stand-in for a page that has not been built yet. It has no fake controls. */
export default function Placeholder({ route }: { route: RouteDef }) {
  return (
    <>
      <header className={styles.header}>
        <h1>{route.label}</h1>
        <p>{route.summary}</p>
      </header>
      <section className={styles.card}>
        <h2>Not built yet</h2>
        <p className={styles.empty}>
          This page arrives in <strong>Phase {route.phase}</strong> of the roadmap. When it does, it will:
        </p>
        <ul className={styles.bullets}>
          {route.willDo.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
