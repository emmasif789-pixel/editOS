import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalStore } from '../lib/db';
import { StoreProvider } from '../lib/store-context';
import BrandProfile from './BrandProfile';

async function setup(store?: LocalStore) {
  const s = store ?? (await LocalStore.open(`test-${crypto.randomUUID()}`));
  const view = render(
    <StoreProvider store={s}>
      <BrandProfile />
    </StoreProvider>,
  );
  await screen.findByRole('form', { name: 'Brand form' });
  return { store: s, ...view };
}
const type = (label: string, text: string) => userEvent.type(screen.getByLabelText(new RegExp(`^${label}`)), text);

beforeEach(() => vi.restoreAllMocks());

describe('Brand Profile page', () => {
  it('shows an empty state and all 15 fields', async () => {
    await setup();
    expect(screen.getByText(/No brands yet/)).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Brand form' }).querySelectorAll('input, textarea')).toHaveLength(15);
  });

  it('refuses to save without a name and shows the error', async () => {
    const { store } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    expect(screen.getByText('Brand name is required.')).toBeInTheDocument();
    expect(await store.count('brands')).toBe(0);
  });

  it('creates a brand, stores clean values, and makes it the active brand', async () => {
    const { store } = await setup();
    await type('Brand name', 'Lahore Coffee Co');
    await type('Preferred languages', 'English{enter}Urdu{enter}English');
    await userEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    expect(await screen.findByText('Saved "Lahore Coffee Co".')).toBeInTheDocument();
    const [saved] = await store.getAll('brands');
    expect(saved?.languages).toEqual(['English', 'Urdu']);
    expect(await store.getSetting('activeBrandId')).toBe(saved?.id);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('edits an existing brand without creating a duplicate', async () => {
    const { store } = await setup();
    await type('Brand name', 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    await screen.findByText('Saved "Acme".');
    await type('Brand name', ' Co');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Saved "Acme Co".');
    expect(await store.count('brands')).toBe(1);
  });

  it('persists: a brand saved in one session is shown in the next', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const first = await setup(await LocalStore.open(name));
    await type('Brand name', 'Persistent Brand');
    await type('Brand voice', 'Warm and direct');
    await userEvent.click(screen.getByRole('button', { name: 'Save brand' }));
    await screen.findByText('Saved "Persistent Brand".');
    first.store.close();
    first.unmount();

    await setup(await LocalStore.open(name));
    expect(screen.getByLabelText(/^Brand name/)).toHaveValue('Persistent Brand');
    expect(screen.getByLabelText(/^Brand voice/)).toHaveValue('Warm and direct');
  });

  it('switches between brands and can change the active brand', async () => {
    const store = await LocalStore.open(`test-${crypto.randomUUID()}`);
    const a = await store.put('brands', { name: 'Alpha' });
    await store.put('brands', { name: 'Beta' });
    await store.setSetting('activeBrandId', a.id);
    await setup(store);
    await userEvent.click(screen.getByRole('button', { name: 'Beta' }));
    expect(screen.getByLabelText(/^Brand name/)).toHaveValue('Beta');
    await userEvent.click(screen.getByRole('button', { name: 'Make active brand' }));
    await waitFor(async () => expect(await store.getSetting('activeBrandId')).not.toBe(a.id));
  });

  it('deletes only after confirmation and clears the active brand', async () => {
    const store = await LocalStore.open(`test-${crypto.randomUUID()}`);
    const a = await store.put('brands', { name: 'Alpha' });
    await store.setSetting('activeBrandId', a.id);
    await setup(store);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await store.count('brands')).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete this brand' }));
    await screen.findByText('Brand deleted.');
    expect(await store.count('brands')).toBe(0);
    expect(await store.getSetting('activeBrandId')).toBeNull();
  });

  it('exports a backup file', async () => {
    const store = await LocalStore.open(`test-${crypto.randomUUID()}`);
    await store.put('brands', { name: 'Alpha' });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await setup(store);
    await userEvent.click(screen.getByRole('button', { name: 'Export backup' }));
    expect(await screen.findByText('Backup created with 1 record.')).toBeInTheDocument();
    expect(click).toHaveBeenCalled();
  });

  it('restores a backup file and shows the brands', async () => {
    const source = await LocalStore.open(`test-${crypto.randomUUID()}`);
    const b = await source.put('brands', { name: 'Imported Brand' });
    await source.setSetting('activeBrandId', b.id);
    const { exportBackup } = await import('../lib/backup');
    const file = new File([JSON.stringify(await exportBackup(source))], 'b.json', { type: 'application/json' });

    await setup();
    await userEvent.upload(document.querySelector('input[type=file]')!, file);
    expect(await screen.findByText('Restored 1 record.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Imported Brand/ })).toBeInTheDocument();
  });

  it('shows a clear error for a bad backup file and changes nothing', async () => {
    const { store } = await setup();
    await userEvent.upload(document.querySelector('input[type=file]')!, new File(['hello'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON');
    expect(await store.count('brands')).toBe(0);
  });
});
