import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    // Loopback only: the app is not reachable from other computers.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // The browser talks to /api on this same address; Vite forwards it to the local backend.
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});
