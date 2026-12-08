import { STORES, type LocalStore, type StoredRecord, type StoreName } from './db';

export interface Backup {
  app: 'editora';
  version: 1;
  exportedAt: string;
  stores: Record<StoreName, StoredRecord[]>;
  settings: Record<string, unknown>;
}

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export async function exportBackup(store: LocalStore): Promise<Backup> {
  const entries = await Promise.all(STORES.map(async (s) => [s, await store.getAll(s)] as const));
  return {
    app: 'editora',
    version: 1,
    exportedAt: new Date().toISOString(),
    stores: Object.fromEntries(entries) as Backup['stores'],
    settings: await store.getAllSettings(),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks a backup file's text. Throws an Error with a plain-English message if anything is wrong. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON, so it cannot be an Editora backup.');
  }
  if (!isRecord(data) || data.app !== 'editora') throw new Error('This is not an Editora backup file.');
  if (data.version !== 1) throw new Error(`Unsupported backup version (${String(data.version)}). This app reads version 1.`);

  const rawStores = isRecord(data.stores) ? data.stores : {};
  const stores = {} as Backup['stores'];
  for (const name of STORES) {
    const list = rawStores[name] ?? [];
    if (!Array.isArray(list)) throw new Error(`The "${name}" section of the backup is damaged.`);
    for (const item of list) {
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id || typeof item.createdAt !== 'string' || typeof item.updatedAt !== 'string') {
        throw new Error(`A record in the "${name}" section is damaged (missing id or dates). Nothing was restored.`);
      }
    }
    stores[name] = list as StoredRecord[];
  }
  return {
    app: 'editora',
    version: 1,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    stores,
    settings: isRecord(data.settings) ? data.settings : {},
  };
}

/** Adds the backup's records to this browser. Records with the same id are overwritten; nothing is deleted. */
export async function restoreBackup(store: LocalStore, backup: Backup): Promise<{ records: number }> {
  let records = 0;
  for (const name of STORES) {
    for (const record of backup.stores[name]) {
      await store.putRaw(name, record);
      records++;
    }
  }
  for (const [key, value] of Object.entries(backup.settings)) await store.setSetting(key, value);
  return { records };
}
