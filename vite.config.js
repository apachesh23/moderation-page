import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // относительные пути: сборка работает из любой папки (GitHub Pages: https://<user>.github.io/moderation-page/)
  base: './',
  // сборка — в docs/: GitHub Pages умеет публиковать ветку main из папки /docs
  build: { outDir: 'docs', emptyOutDir: true },
  server: { port: 5173, open: true },
});
