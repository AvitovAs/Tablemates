import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

const alias = { '@shared': resolve(import.meta.dirname, '../src/shared') };

export default defineConfig({
  main: { resolve: { alias } },
  // The window runs sandboxed, and a sandboxed preload script must be CommonJS.
  preload: {
    resolve: { alias },
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: { resolve: { alias }, plugins: [react()] },
});
