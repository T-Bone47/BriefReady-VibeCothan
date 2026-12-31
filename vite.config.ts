import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import api from './api/review';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'dotenv';

// Local reviews must never fall back to another project's inherited key.
function loadLocalCredentials(root: string) {
  const file = root + '/.env';
  const env = existsSync(file) ? parse(readFileSync(file)) : {};
  process.env.GEMINI_API_KEY = env.GEMINI_API_KEY?.trim() || '';
  process.env.GEMINI_MODEL = env.GEMINI_MODEL?.trim() || '';
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-review',
      configureServer(server) {
        loadLocalCredentials(server.config.root);
        server.middlewares.use('/api/review', api);
      },
      configurePreviewServer(server) {
        loadLocalCredentials(server.config.root);
        server.middlewares.use('/api/review', api);
      },
    },
  ],
});
