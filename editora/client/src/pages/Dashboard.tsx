import { useEffect, useState } from 'react';
import { type StoreName } from '../lib/db';
import { useHealth } from '../lib/useHealth';
import { useStore } from '../lib/store-context';
import styles from './page.module.css';

interface DashboardData {
  brandName: string | null;
  counts: Record<StoreName, number>;
}

export default function Dashboard() {
  const store = useStore();
  const { state, retry } = useHealth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [counts, activeId] = await Promise.all([store.counts(), store.getSetting<string>('activeBrandId')]);
        const brand = activeId ? await store.get('brands', activeId) : undefined;
        if (!cancelled) setData({ counts, brandName: typeof brand?.name === 'string' ? brand.name : null });
      } catch (error) {
        if (!cancelled) setStorageError(error instanceof Error ? error.message : 'Could not read local data.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <>
      <header className={styles.header}>
        <h1>Dashboard</h1>
        <p>Everything here is read from your own data on this computer. Nothing is sample or estimated.</p>
      </header>

      {state.phase === 'error' && (
        <div className={`${styles.notice} ${styles.bad}`} role="alert">
          {state.message}
          <button className={styles.btn} onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {storageError && (
        <div className={`${styles.notice} ${styles.bad}`} role="alert">
          {storageError}
        </div>
      )}

      <div className={styles.grid}>
        <section className={styles.card} aria-label="Active brand">
          <h2>Active brand</h2>
          {!data ? (
            <p className={styles.empty}>Loading…</p>
          ) : data.brandName ? (
            <p className={styles.big}>{data.brandName}</p>
          ) : (
            <p className={styles.empty}>No brand yet. Brand profiles arrive in Phase 2.</p>
          )}
        </section>

        <CountCard label="Recent trend submissions" count={data?.counts.trends} empty="No references submitted yet." />
        <CountCard label="Creative opportunities" count={data?.counts.opportunities} empty="No opportunities evaluated yet." />
        <CountCard label="Approved content concepts" count={data?.counts.concepts} empty="No concepts approved yet." />
        <CountCard label="Recent editing projects" count={data?.counts.projects} empty="No projects yet." />

        <section className={styles.card} aria-label="Local engine">
          <h2>Local engine</h2>
          {state.phase === 'loading' && <p className={styles.empty}>Checking…</p>}
          {state.phase === 'error' && <span className={`${styles.pill} ${styles.bad}`}>Not running</span>}
          {state.phase === 'ok' && <span className={`${styles.pill} ${styles.ok}`}>Running</span>}
        </section>
      </div>
    </>
  );
}

function CountCard({ label, count, empty }: { label: string; count: number | undefined; empty: string }) {
  return (
    <section className={styles.card} aria-label={label}>
      <h2>{label}</h2>
      {count === undefined ? (
        <p className={styles.empty}>Loading…</p>
      ) : count === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <p className={styles.big}>{count}</p>
      )}
    </section>
  );
}
