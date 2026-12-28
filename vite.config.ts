import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base` doit correspondre au nom du dépôt GitHub pour GitHub Pages.
export default defineConfig({
  base: '/guitar-coach/',
  plugins: [react()],
});
