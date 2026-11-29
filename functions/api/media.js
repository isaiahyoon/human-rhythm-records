import { releases, tracks } from '../../src/track.js';

export async function onRequestGet({ request, env }, catalog = { releases, tracks }) {
  const match = new URL(request.url).pathname.match(/^\/api\/media\/(preview|artwork)\/([a-z0-9-]+)$/);
  if (!match) return new Response('Not found', { status: 404 });
  const [, type, id] = match;
  const item = (type === 'preview' ? catalog.tracks : catalog.releases).find((entry) => entry.id === id);
  const key = type === 'preview' ? item?.previewKey : item?.artworkKey;
  if (!key || !key.startsWith(type === 'preview' ? 'previews/' : 'artwork/')) {
    return new Response('Not found', { status: 404 });
  }
  if (!env.AUDIO_BUCKET) return new Response('Media storage is not configured.', { status: 503 });

  let object;
  try {
    object = await env.AUDIO_BUCKET.get(key, { range: request.headers });
  } catch (error) {
    console.error('Could not read public media:', error);
    return new Response('Media is temporarily unavailable.', { status: 503 });
  }
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'Content-Type': type === 'preview' ? 'audio/mpeg' : 'image/png',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  });
  if (object.range && 'offset' in object.range && 'length' in object.range) {
    const { offset, length } = object.range;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set('Content-Length', String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(object.size));
  return new Response(object.body, { headers });
}
