import { resolve } from 'node:path';
import { defineConfig } from 'vite';

function configureCatalogRoute(server) {
  server.middlewares.use((request, _response, next) => {
    if (request.method === 'GET' || request.method === 'HEAD') {
      request.url = request.url.replace(/^\/catalog(?=\?|$)/, '/catalog/index.html');
    }
    next();
  });
}

export default defineConfig({
  plugins: [{
    name: 'catalog-route',
    configureServer: configureCatalogRoute,
    configurePreviewServer: configureCatalogRoute,
  }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        catalog: resolve(process.cwd(), 'catalog/index.html'),
      },
    },
  },
});
