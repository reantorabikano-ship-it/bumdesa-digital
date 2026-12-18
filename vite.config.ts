import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [svelte()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // WebView Android 7 (Chrome 51+) yang sudah diperbarui; es2019 aman untuk WebView modern
    target: ['es2019', 'chrome69'],
    outDir: 'dist',
    chunkSizeWarningLimit: 3000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
