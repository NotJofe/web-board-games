import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Rutas relativas: la web funciona en la raíz o en una subcarpeta, como en GitHub Pages.
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Las partidas completas en pantalla tardan varios segundos si el equipo está ocupado.
    testTimeout: 30_000,
    setupFiles: './vitest.setup.ts',
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
  },
});
