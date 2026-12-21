/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative paths: works on GitHub Pages under /<repo>/ and when opened from any folder.
  base: './',
  plugins: [preact()],
  test: {
    include: ['tests/**/*.test.ts'],
    // Solvability sweeps generate thousands of houses.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
