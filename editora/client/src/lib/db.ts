import { openDB, type IDBPDatabase } from 'idb';

/** Every kind of record Editora keeps. Later phases fill these in. */
export const STORES = ['brands', 'trends', 'opportunities', 'concepts', 'projects'] as const;
export type StoreName = (typeof STORES)[number];

export interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  [field: string]: unknown;
}

const DB_NAME = 'editora';
const DB_VERSION = 1;

export function newId(): string {
  return crypto.randomUUID();
}

/** A thin, typed wrapper around the browser's IndexedDB. All data stays on this computer. */
export class LocalStore {
  private constructor(private readonly db: IDBPDatabase) {}

  static async open(name: string = DB_NAME): Promise<LocalStore> {
    if (typeof indexedDB === 'undefined') {
      throw new Error('This browser does not provide local storage (IndexedDB). Private-browsing mode can cause this.');
    }
    const db = await openDB(name, DB_VERSION, {
      upgrade(database) {
        for (const store of STORES) {
          if (!database.objectStoreNames.contains(store)) database.createObjectStore(store, { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings', { keyPath: 'key' });
      },
    });
    return new LocalStore(db);
  }

  close(): void {
    this.db.close();
  }

  /** Saves a record. Fills in id and timestamps when they are missing. */
  async put<T extends Record<string, unknown>>(store: StoreName, record: T & { id?: string; createdAt?: string }) {
    const timestamp = new Date().toISOString();
    const saved = {
      ...record,
      id: record.id ?? newId(),
      createdAt: record.createdAt ?? timestamp,
      updatedAt: timestamp,
    } as StoredRecord;
    await this.db.put(store, saved);
    return saved;
  }

  /** Writes a record exactly as given (used by backup restore so original timestamps survive). */
  async putRaw(store: StoreName, record: StoredRecord): Promise<void> {
    await this.db.put(store, record);
  }

  async getAllSettings(): Promise<Record<string, unknown>> {
    const rows = (await this.db.getAll('settings')) as { key: string; value: unknown }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async get(store: StoreName, id: string): Promise<StoredRecord | undefined> {
    return this.db.get(store, id);
  }

  async getAll(store: StoreName): Promise<StoredRecord[]> {
    const all = (await this.db.getAll(store)) as StoredRecord[];
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async remove(store: StoreName, id: string): Promise<void> {
    await this.db.delete(store, id);
  }

  async count(store: StoreName): Promise<number> {
    return this.db.count(store);
  }

  async counts(): Promise<Record<StoreName, number>> {
    const entries = await Promise.all(STORES.map(async (s) => [s, await this.count(s)] as const));
    return Object.fromEntries(entries) as Record<StoreName, number>;
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.put('settings', { key, value });
  }

  async getSetting<T>(key: string): Promise<T | undefined> {
    const row = (await this.db.get('settings', key)) as { value: T } | undefined;
    return row?.value;
  }
}
