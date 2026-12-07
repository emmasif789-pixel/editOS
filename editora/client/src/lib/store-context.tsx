import { createContext, useContext, type ReactNode } from 'react';
import type { LocalStore } from './db';

const StoreContext = createContext<LocalStore | null>(null);

export function StoreProvider({ store, children }: { store: LocalStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): LocalStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside <StoreProvider>');
  return store;
}
