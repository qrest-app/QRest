import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The web app reads packages/shared from its TypeScript source, not from its
// CommonJS build: Vite compiles it like the app's own files, so a change in the
// shared types shows up without building the shared package first.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@qrest/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
});
