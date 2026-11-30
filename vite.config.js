import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        catalog: resolve(process.cwd(), 'catalog/index.html'),
      },
    },
  },
});
