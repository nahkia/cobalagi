import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' agar hasil build dapat dijalankan dari folder/hosting statis mana pun.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
});
