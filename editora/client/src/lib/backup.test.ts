import { describe, expect, it } from 'vitest';
import { exportBackup, parseBackup, restoreBackup } from './backup';
import { LocalStore } from './db';

const fresh = () => LocalStore.open(`test-${crypto.randomUUID()}`);

describe('backup', () => {
  it('round-trips data into a different empty browser store, keeping timestamps', async () => {
    const a = await fresh();
    const brand = await a.put('brands', { name: 'Acme', languages: ['English'] });
    await a.put('trends', { title: 'T' });
    await a.setSetting('activeBrandId', brand.id);
    const json = JSON.stringify(await exportBackup(a));

    const b = await fresh();
    const result = await restoreBackup(b, parseBackup(json));
    expect(result.records).toBe(2);
    expect(await b.get('brands', brand.id)).toEqual(brand);
    expect(await b.getSetting('activeBrandId')).toBe(brand.id);
  });

  it('restoring never deletes existing records', async () => {
    const a = await fresh();
    await a.put('brands', { name: 'From backup' });
    const backup = parseBackup(JSON.stringify(await exportBackup(a)));
    const b = await fresh();
    await b.put('brands', { name: 'Already here' });
    await restoreBackup(b, backup);
    expect(await b.count('brands')).toBe(2);
  });

  it.each([
    ['not json', '{oops', /not valid JSON/],
    ['wrong app', JSON.stringify({ app: 'other', version: 1 }), /not an Editora backup/],
    ['wrong version', JSON.stringify({ app: 'editora', version: 9 }), /Unsupported backup version/],
    ['array', '[]', /not an Editora backup/],
    ['damaged section', JSON.stringify({ app: 'editora', version: 1, stores: { brands: 'x' } }), /"brands" section of the backup is damaged/],
    ['record missing id', JSON.stringify({ app: 'editora', version: 1, stores: { brands: [{ name: 'x' }] } }), /damaged/],
  ])('rejects a bad file: %s', (_n, text, message) => {
    expect(() => parseBackup(text)).toThrow(message);
  });

  it('accepts an empty but valid backup', () => {
    expect(parseBackup(JSON.stringify({ app: 'editora', version: 1 })).stores.brands).toEqual([]);
  });
});
