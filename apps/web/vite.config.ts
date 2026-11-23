import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The web app reads packages/shared from its TypeScript source, not from its
// CommonJS build: Vite compiles it like the app's own files, so a change in the
// shared types shows up without building the shared package first.
//
// Port 5173, and no other: the API allows only the origin http://localhost:5173
// outside production (CORS, PR #23; components.md section 4). With strictPort,
// Vite stops when the port is taken instead of moving to 5174, where every API
// call would be refused.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  resolve: {
    alias: {
      '@qrest/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
});
