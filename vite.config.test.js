import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('local navigation serves distinct home and catalog pages', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, open: false },
  });
  t.after(() => server.close());
  await server.listen();
  const origin = server.resolvedUrls.local[0];

  const home = await fetch(origin);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<title>Human Rhythm Records/);

  for (const path of ['catalog', 'catalog/', 'catalog/index.html', 'catalog?purchase=cancelled&track=no-fear']) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200);
    assert.match(await response.text(), /<title>Music Catalog — Human Rhythm Records<\/title>/, path);
  }

  const head = await fetch(new URL('catalog', origin), { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.match(head.headers.get('content-type'), /text\/html/);
  assert.equal(await head.text(), '');
});
