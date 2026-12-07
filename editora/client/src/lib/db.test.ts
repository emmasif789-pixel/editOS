import { describe, expect, it } from 'vitest';
import { LocalStore, STORES } from './db';

const freshName = () => `test-${crypto.randomUUID()}`;

describe('LocalStore', () => {
  it('saves a record and fills in id and timestamps', async () => {
    const store = await LocalStore.open(freshName());
    const saved = await store.put('brands', { name: 'Acme' });
    expect(saved.id).toMatch(/[0-9a-f-]{36}/);
    expect(saved.createdAt).toBeTruthy();
    expect(saved.updatedAt).toBeTruthy();
    expect(await store.get('brands', saved.id)).toEqual(saved);
  });

  it('updates an existing record without changing createdAt', async () => {
    const store = await LocalStore.open(freshName());
    const first = await store.put('brands', { name: 'Acme' });
    const second = await store.put('brands', { ...first, name: 'Acme Co' });
    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect((await store.get('brands', first.id))?.name).toBe('Acme Co');
    expect(await store.count('brands')).toBe(1);
  });

  it('lists the most recently updated first', async () => {
    const store = await LocalStore.open(freshName());
    const a = await store.put('trends', { title: 'A' });
    await new Promise((r) => setTimeout(r, 5));
    const b = await store.put('trends', { title: 'B' });
    expect((await store.getAll('trends')).map((r) => r.id)).toEqual([b.id, a.id]);
  });

  it('removes records', async () => {
    const store = await LocalStore.open(freshName());
    const saved = await store.put('projects', { title: 'X' });
    await store.remove('projects', saved.id);
    expect(await store.get('projects', saved.id)).toBeUndefined();
  });

  it('counts every store, starting at zero', async () => {
    const store = await LocalStore.open(freshName());
    const counts = await store.counts();
    expect(Object.keys(counts).sort()).toEqual([...STORES].sort());
    expect(Object.values(counts).every((n) => n === 0)).toBe(true);
  });

  it('stores and reads settings', async () => {
    const store = await LocalStore.open(freshName());
    expect(await store.getSetting('activeBrandId')).toBeUndefined();
    await store.setSetting('activeBrandId', 'abc');
    expect(await store.getSetting('activeBrandId')).toBe('abc');
  });

  it('keeps data after the database is closed and re-opened (persistence)', async () => {
    const name = freshName();
    const first = await LocalStore.open(name);
    const saved = await first.put('brands', { name: 'Persistent Brand' });
    await first.setSetting('activeBrandId', saved.id);
    first.close();

    const second = await LocalStore.open(name);
    expect((await second.get('brands', saved.id))?.name).toBe('Persistent Brand');
    expect(await second.getSetting('activeBrandId')).toBe(saved.id);
  });
});
