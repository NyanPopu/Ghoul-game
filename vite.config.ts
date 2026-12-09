import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 5173, strictPort: false, allowedHosts: true, open: '/dev.html' },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { input: 'dev.html' },
  },
});
