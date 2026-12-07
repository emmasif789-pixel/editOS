import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { Health } from './lib/api';
import { LocalStore } from './lib/db';
import { StoreProvider } from './lib/store-context';

const health: Health = {
  status: 'ok',
  time: '2026-01-01T00:00:00.000Z',
  tools: {
    ffmpeg: { available: true, version: 'ffmpeg version 9.0' },
    ffprobe: { available: true, version: 'ffprobe version 9.0' },
    ollama: { available: false, serverRunning: false, error: 'not installed or not on PATH' },
  },
};

function mockBackend(ok: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      if (!ok) throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(health), { status: 200 });
    }),
  );
}

async function renderApp(store?: LocalStore) {
  const s = store ?? (await LocalStore.open(`test-${crypto.randomUUID()}`));
  render(
    <StoreProvider store={s}>
      <App />
    </StoreProvider>,
  );
  return s;
}

beforeEach(() => {
  window.location.hash = '';
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('navigation', () => {
  it('shows all eight sections', async () => {
    mockBackend(true);
    await renderApp();
    const names = ['Dashboard', 'Brand Profile', 'Trend Intelligence', 'Opportunity Library', 'Creative Studio', 'Video Editor', 'Projects', 'Settings'];
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const name of names) expect(nav).toHaveTextContent(name);
    expect(nav.querySelectorAll('a')).toHaveLength(8);
  });

  it('opens a page when its link is clicked and marks it as current', async () => {
    mockBackend(true);
    await renderApp();
    await userEvent.click(screen.getByRole('link', { name: /Video Editor/ }));
    expect(await screen.findByRole('heading', { name: 'Video Editor' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Video Editor/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText(/Not built yet/)).toBeInTheDocument();
  });

  it('falls back to the dashboard for an unknown address', async () => {
    mockBackend(true);
    window.location.hash = '#/nonsense';
    await renderApp();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});

describe('dashboard', () => {
  it('shows honest empty states and no invented numbers', async () => {
    mockBackend(true);
    await renderApp();
    expect(await screen.findByText(/No brand yet/)).toBeInTheDocument();
    expect(screen.getByText('No references submitted yet.')).toBeInTheDocument();
    expect(screen.getByText('No opportunities evaluated yet.')).toBeInTheDocument();
    expect(screen.getByText('No concepts approved yet.')).toBeInTheDocument();
    expect(screen.getByText('No projects yet.')).toBeInTheDocument();
  });

  it('shows the active brand and real counts from local storage', async () => {
    mockBackend(true);
    const store = await LocalStore.open(`test-${crypto.randomUUID()}`);
    const brand = await store.put('brands', { name: 'Lahore Coffee Co' });
    await store.setSetting('activeBrandId', brand.id);
    await store.put('trends', { title: 't1' });
    await store.put('trends', { title: 't2' });
    await renderApp(store);
    expect(await screen.findByText('Lahore Coffee Co')).toBeInTheDocument();
    const trends = screen.getByLabelText('Recent trend submissions');
    expect(await screen.findByText('2', { selector: 'p' })).toBeInTheDocument();
    expect(trends).toHaveTextContent('2');
  });

  it('says the local engine is running when the backend answers', async () => {
    mockBackend(true);
    await renderApp();
    await waitFor(() => expect(screen.getByLabelText('Local engine')).toHaveTextContent('Running'));
  });

  it('shows an error with a retry button when the backend is unreachable', async () => {
    mockBackend(false);
    await renderApp();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the local engine');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByLabelText('Local engine')).toHaveTextContent('Not running');
  });

  it('retry recovers once the backend is back', async () => {
    mockBackend(false);
    await renderApp();
    await screen.findByRole('alert');
    mockBackend(true);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByLabelText('Local engine')).toHaveTextContent('Running'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('settings', () => {
  it('reports found and missing tools from the backend', async () => {
    mockBackend(true);
    window.location.hash = '#/settings';
    await renderApp();
    expect(await screen.findByText('ffmpeg version 9.0')).toBeInTheDocument();
    const tools = screen.getByLabelText('Local tools');
    expect(tools).toHaveTextContent('Found');
    expect(tools).toHaveTextContent('Missing');
    expect(tools).toHaveTextContent('not installed or not on PATH');
  });

  it('lists every storage area with its count', async () => {
    mockBackend(true);
    window.location.hash = '#/settings';
    await renderApp();
    const stored = await screen.findByLabelText('Stored data');
    await waitFor(() => expect(stored).toHaveTextContent('brands'));
    expect(stored).toHaveTextContent('projects');
  });
});
