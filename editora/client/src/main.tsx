import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LocalStore } from './lib/db';
import { StoreProvider } from './lib/store-context';
import './styles/global.css';

async function boot() {
  const root = createRoot(document.getElementById('root')!);
  try {
    const store = await LocalStore.open();
    root.render(
      <StrictMode>
        <StoreProvider store={store}>
          <App />
        </StoreProvider>
      </StrictMode>,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    root.render(
      <div role="alert" style={{ padding: 40, maxWidth: 560 }}>
        <h1>Editora could not start</h1>
        <p>{message}</p>
      </div>,
    );
  }
}

void boot();
