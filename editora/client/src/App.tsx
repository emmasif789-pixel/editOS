import styles from './App.module.css';
import { ROUTES } from './lib/routes';
import { useHashRoute } from './lib/useHashRoute';
import BrandProfile from './pages/BrandProfile';
import Dashboard from './pages/Dashboard';
import Placeholder from './pages/Placeholder';
import Settings from './pages/Settings';

export default function App() {
  const path = useHashRoute();
  const route = ROUTES.find((r) => r.path === path) ?? ROUTES[0]!;

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandName}>
            Edit<span>ora</span>
          </div>
          <p className={styles.tagline}>Understand the market. Understand the brand. Make creative decisions. Produce the content.</p>
        </div>
        <nav className={styles.nav} aria-label="Main">
          {ROUTES.map((r) => (
            <a
              key={r.path}
              href={`#/${r.path}`}
              className={`${styles.link} ${r.path === path ? styles.active : ''}`}
              aria-current={r.path === path ? 'page' : undefined}
            >
              {r.label}
              {r.phase !== null && <span className={styles.soon}>Phase {r.phase}</span>}
            </a>
          ))}
        </nav>
      </aside>
      <main className={styles.main}>
        {route.path === 'dashboard' && <Dashboard />}
        {route.path === 'brand-profile' && <BrandProfile />}
        {route.path === 'settings' && <Settings />}
        {route.phase !== null && <Placeholder route={route} />}
      </main>
    </div>
  );
}
