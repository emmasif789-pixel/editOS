import { useEffect, useState } from 'react';
import type { ToolStatus } from '../lib/api';
import { STORES, type StoreName } from '../lib/db';
import { useHealth } from '../lib/useHealth';
import { useStore } from '../lib/store-context';
import styles from './page.module.css';

export default function Settings() {
  const store = useStore();
  const { state, retry } = useHealth();
  const [counts, setCounts] = useState<Record<StoreName, number> | null>(null);

  useEffect(() => {
    let cancelled = false;
    store.counts().then((c) => !cancelled && setCounts(c));
    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <>
      <header className={styles.header}>
        <h1>Settings</h1>
        <p>What Editora found on this computer, and what it has stored. Your data never leaves this machine.</p>
      </header>

      <div className={styles.grid}>
        <section className={styles.card} aria-label="Local tools">
          <h2>Local tools</h2>
          {state.phase === 'loading' && <p className={styles.empty}>Checking…</p>}
          {state.phase === 'error' && (
            <p className={styles.empty} role="alert">
              {state.message}
              <button className={styles.btn} onClick={retry}>
                Try again
              </button>
            </p>
          )}
          {state.phase === 'ok' && (
            <ul className={styles.list}>
              <ToolRow name="FFmpeg" status={state.health.tools.ffmpeg} />
              <ToolRow name="FFprobe" status={state.health.tools.ffprobe} />
              <ToolRow name="Ollama" status={state.health.tools.ollama} />
              <li className={styles.row}>
                <span>
                  Ollama service
                  <small>
                    {state.health.tools.ollama.serverRunning
                      ? `Models: ${state.health.tools.ollama.models?.join(', ') || 'none installed'}`
                      : 'Not running'}
                  </small>
                </span>
                <span className={`${styles.pill} ${state.health.tools.ollama.serverRunning ? styles.ok : styles.warn}`}>
                  {state.health.tools.ollama.serverRunning ? 'Running' : 'Off'}
                </span>
              </li>
            </ul>
          )}
        </section>

        <section className={styles.card} aria-label="Stored data">
          <h2>Stored data (this browser)</h2>
          {!counts ? (
            <p className={styles.empty}>Loading…</p>
          ) : (
            <ul className={styles.list}>
              {STORES.map((s) => (
                <li key={s} className={styles.row}>
                  <span>{s}</span>
                  <strong>{counts[s]}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function ToolRow({ name, status }: { name: string; status: ToolStatus }) {
  return (
    <li className={styles.row}>
      <span>
        {name}
        <small>{status.available ? status.version : status.error}</small>
      </span>
      <span className={`${styles.pill} ${status.available ? styles.ok : styles.bad}`}>
        {status.available ? 'Found' : 'Missing'}
      </span>
    </li>
  );
}
