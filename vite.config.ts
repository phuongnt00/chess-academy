import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' => build chạy được ở mọi đường dẫn (Vercel, GitHub Pages, hosting tĩnh)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
});
