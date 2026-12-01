import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { album, albums, tracks } from './track.js';

const source = readFileSync(new URL('./catalog-page.js', import.meta.url), 'utf8');

function renderCatalog() {
  const element = (dataset = {}) => ({
    dataset,
    disabled: false,
    value: '',
    textContent: '',
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    addEventListener(name, callback) { this[name] = callback; },
    pause() {},
    load() {},
  });
  const trackButton = element({ trackBuy: tracks[0].id });
  const albumButton = element({ albumBuy: album.id });
  const elements = new Map();
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    querySelectorAll(selector) {
      if (selector === '[data-track-buy]') return [trackButton];
      if (selector === '[data-album-buy]') return [albumButton];
      return [];
    },
  };
  const window = new EventTarget();
  const redirects = [];
  window.location = { search: '', assign(url) { redirects.push(url); } };
  const context = createContext({
    document, window, album, albums, tracks, URLSearchParams, console,
    fetch: async () => new Response(JSON.stringify({ url: 'https://checkout.stripe.com/test' }), {
      headers: { 'Content-Type': 'application/json' },
    }),
  });
  runInContext(source.replace(/^import .*;\n/gm, ''), context);
  return {
    trackButton, albumButton, redirects,
    status: document.querySelector('#checkout-status'),
    show(persisted) {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
    },
  };
}

for (const kind of ['track', 'album']) {
  test(`${kind} purchase can be retried after cached-page restoration`, async () => {
    const catalog = renderCatalog();
    const button = catalog[`${kind}Button`];
    button.click();
    assert.equal(button.disabled, true);
    await new Promise(setImmediate);
    assert.equal(catalog.redirects.length, 1);
    assert.equal(button.disabled, true);

    catalog.show(false);
    assert.equal(button.disabled, true);
    assert.match(catalog.status.textContent, /Opening secure checkout/);

    catalog.show(true);
    assert.equal(catalog.trackButton.disabled, false);
    assert.equal(catalog.albumButton.disabled, false);
    assert.equal(catalog.status.textContent, '');

    button.click();
    await new Promise(setImmediate);
    assert.equal(catalog.redirects.length, 2);
  });
}

test('cached-page restoration preserves status when no purchase is pending', () => {
  const catalog = renderCatalog();
  catalog.status.textContent = 'Payment received. Verify your purchase to start each download.';
  catalog.show(true);
  assert.equal(catalog.status.textContent, 'Payment received. Verify your purchase to start each download.');
});
