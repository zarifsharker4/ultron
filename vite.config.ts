import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the same build works on the web, in Capacitor WebView (https://localhost) and in Electron (file://).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  server: { host: '0.0.0.0', port: 5173 },
  preview: { host: '0.0.0.0', port: 3000 },
});
