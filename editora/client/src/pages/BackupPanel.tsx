import { useRef, useState } from 'react';
import { exportBackup, MAX_BACKUP_BYTES, parseBackup, restoreBackup } from '../lib/backup';
import { useStore } from '../lib/store-context';
import styles from './page.module.css';

type Msg = { kind: 'good' | 'bad'; text: string } | null;

export default function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const store = useStore();
  const [msg, setMsg] = useState<Msg>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onExport() {
    try {
      const backup = await exportBackup(store);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `editora-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      const total = Object.values(backup.stores).reduce((n, l) => n + l.length, 0);
      setMsg({ kind: 'good', text: `Backup created with ${total} record${total === 1 ? '' : 's'}.` });
    } catch (e) {
      setMsg({ kind: 'bad', text: `Export failed: ${e instanceof Error ? e.message : 'unknown error'}` });
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('That file is larger than 20 MB, so it is not an Editora backup.');
      const backup = parseBackup(await file.text());
      const { records } = await restoreBackup(store, backup);
      setMsg({ kind: 'good', text: `Restored ${records} record${records === 1 ? '' : 's'}.` });
      onRestored();
    } catch (e) {
      setMsg({ kind: 'bad', text: e instanceof Error ? e.message : 'Restore failed.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <section className={`${styles.card} ${styles.spaced}`} aria-label="Backup and restore">
      <h2>Backup and restore</h2>
      <p className={styles.empty}>
        Export everything to a JSON file you keep. Restoring adds the file&apos;s records to this browser and overwrites any with the same ID; it never deletes anything.
      </p>
      {msg && (
        <div className={`${styles.notice} ${msg.kind === 'good' ? styles.good : styles.bad} ${styles.spaced}`} role={msg.kind === 'bad' ? 'alert' : 'status'}>
          {msg.text}
        </div>
      )}
      <div className={`${styles.actions} ${styles.spaced}`}>
        <button className={styles.btnPlain} onClick={onExport}>
          Export backup
        </button>
        <label className={styles.btnPlain}>
          Restore from file
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
    </section>
  );
}
