import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  allowedHosts: true,
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: 'dev.html',
    },
  },
});
