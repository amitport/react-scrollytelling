import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tsconfig from './tsconfig.json' with { type: 'json' };

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: './',
  resolve: command === 'serve' && !isPreview ? {
    alias: Object.fromEntries(
      Object.entries(tsconfig.compilerOptions.paths)
        // Match exact public entry points before the package root alias.
        .sort(([a], [b]) => b.length - a.length)
        .map(([name, [path]]) => [name, fileURLToPath(new URL(path, import.meta.url))]),
    ),
    dedupe: ['react', 'react-dom', 'framer-motion'],
  } : undefined,
}));
