import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const server = { host: '127.0.0.1', port: 4194, strictPort: true };

export default defineConfig({
  root: path('./'),
  publicDir: path('../../public/'),
  cacheDir: path('../../node_modules/.vite-concepts'),
  base: './',
  assetsInclude: ['**/*.glb'],
  plugins: [react()],
  server,
  preview: server,
  build: {
    target: 'es2022',
    outDir: path('../../output/portfolio-concepts/site'),
    emptyOutDir: true,
  },
});
