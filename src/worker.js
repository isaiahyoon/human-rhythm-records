import { onRequestPost } from '../functions/api/create-checkout-session.js';
import { onRequestGet } from '../functions/api/download.js';
import { onRequestGet as getMedia } from '../functions/api/media.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/catalog') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      const assetUrl = new URL(request.url);
      assetUrl.pathname = '/catalog/index.html';
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }
    if (path === '/api/create-checkout-session') {
      if (request.method !== 'POST') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
      }
      return onRequestPost({ request, env });
    }
    if (path === '/api/download') {
      if (request.method !== 'GET') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
      }
      return onRequestGet({ request, env });
    }
    if (path.startsWith('/api/media/')) {
      if (request.method !== 'GET') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
      }
      return getMedia({ request, env });
    }
    if (path.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
