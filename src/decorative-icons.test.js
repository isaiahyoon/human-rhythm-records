import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { products, coverUrl } from './catalog.js';
import { album, tracks } from './track.js';
import { money, findProduct, totals, validateCart, filterProducts } from './shop.js';

const html = readFileSync(new URL('../archive/vinyl-storefront.html', import.meta.url), 'utf8');
const homeHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const catalogHtml = readFileSync(new URL('../catalog/index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');

function renderApp() {
  const elements = new Map();
  const element = () => ({
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    toggleAttribute() {},
    querySelector() { return element(); },
    querySelectorAll() { return []; },
    addEventListener() {},
    append() {},
    focus() {},
    showModal() { this.open = true; },
  });
  const icons = [...html.matchAll(/<span\b[^>]*data-icon="([^"]+)"[^>]*>/g)]
    .map((match) => ({ ...element(), dataset: { icon: match[1] } }));
  const document = {
    body: element(),
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    querySelectorAll(selector) { return selector === '[data-icon]' ? icons : []; },
    addEventListener() {},
  };
  const context = createContext({
    document, products, coverUrl, money, findProduct, totals, validateCart, filterProducts,
    localStorage: { getItem() { return null; } },
    console, setTimeout, clearTimeout,
  });
  runInContext(main.replace(/^import .*;\n/gm, ''), context);
  return { context, elements, icons };
}

test('static decorative stars and arrows render as hidden SVGs', () => {
  const { icons } = renderApp();
  for (const name of ['spark', 'arrow-right', 'arrow-up-right']) {
    const matching = icons.filter((icon) => icon.dataset.icon === name);
    assert.ok(matching.length > 0, `missing ${name} placeholders`);
    for (const icon of matching) {
      assert.match(icon.innerHTML, /^<svg\b[^>]*aria-hidden="true">/);
      assert.match(icon.innerHTML, /stroke="currentColor"/);
    }
  }
  assert.doesNotMatch(html, /[✳↗→]/);
  assert.doesNotMatch(main, /[✳↗→]/);
});

test('landing page links to the separate Human Rhythm music catalog', () => {
  assert.match(homeHtml, /<title>Human Rhythm Records/);
  assert.match(homeHtml, /<link rel="stylesheet" href="\/src\/styles\.css"/);
  assert.match(homeHtml, /href="\/catalog">Browse the catalog/);
  assert.match(homeHtml, /aria-label="Human Rhythm Records home"/);
  assert.match(homeHtml, /\/images\/hrr\/hrr-logo\.png/);
  assert.equal((homeHtml.match(/\/images\/painted-musicians\/[^"]+\.webp/g) || []).length, 5);
  assert.doesNotMatch(homeHtml, /id="listening-room"|catalog-player|track-preview/);
  assert.match(homeHtml, /\/images\/hrr\/groove-gospel-orchestra\.png/);
  assert.doesNotMatch(homeHtml, /Jasa|jasas-records/i);
  assert.doesNotMatch(homeHtml, /Psalm 32/i);
});

test('homepage and catalog share the same navigation', () => {
  const nav = (page) => page.match(/<nav class="single-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  const homeNav = nav(homeHtml);
  const catalogNav = nav(catalogHtml);
  assert.match(homeNav, /<a href="\/" aria-current="page">Home<\/a>\s*<a href="\/catalog">Catalog<\/a>/);
  assert.match(catalogNav, /<a href="\/">Home<\/a>\s*<a href="\/catalog" aria-current="page">Catalog<\/a>/);
  assert.equal(catalogNav?.replace(' aria-current="page"', ''), homeNav?.replace(' aria-current="page"', ''));
  assert.doesNotMatch(homeNav, /our.story/i);
});

test('social cards use the same accessible, correctly sized preview image', () => {
  const ogImage = homeHtml.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  const twitterImage = homeHtml.match(/<meta name="twitter:image" content="([^"]+)"/)?.[1];
  assert.ok(ogImage);
  assert.equal(twitterImage, ogImage);
  const imageUrl = new URL(ogImage);
  assert.equal(imageUrl.protocol, 'https:');
  assert.equal(imageUrl.hostname, 'humanrhythmrecords.com');
  assert.match(imageUrl.pathname, /^\/images\/[^/]+\.png$/);
  const image = readFileSync(new URL(`../public${imageUrl.pathname}`, import.meta.url));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const width = Number(homeHtml.match(/<meta property="og:image:width" content="(\d+)"/)?.[1]);
  const height = Number(homeHtml.match(/<meta property="og:image:height" content="(\d+)"/)?.[1]);
  assert.equal(image.readUInt32BE(16), width);
  assert.equal(image.readUInt32BE(20), height);
  assert.match(homeHtml, /<meta property="og:image:alt" content="[^"]+"/);
  assert.match(homeHtml, /<meta name="twitter:image:alt" content="[^"]+"/);
});

test('catalog organizes the album and single for preview and purchase', () => {
  assert.match(catalogHtml, /<title>Music Catalog — Human Rhythm Records/);
  assert.match(catalogHtml, /data-album-buy="the-source"/);
  assert.match(catalogHtml, /The Source/);
  assert.match(catalogHtml, /\$6\.99/);
  assert.match(catalogHtml, /data-product-kind="single"/);
  assert.match(catalogHtml, /Field Pulling Mustard/);
  assert.match(catalogHtml, /data-track-preview="field-pulling-mustard"/);
  assert.match(catalogHtml, /id="catalog-player"/);
  assert.match(catalogHtml, /id="checkout-status" role="status" aria-live="polite"/);
  assert.equal((catalogHtml.match(/class="music-product-tag"/g) || []).length, 2);
  assert.doesNotMatch(catalogHtml, /class="product-tag"/);
  assert.deepEqual(
    [...catalogHtml.matchAll(/data-track-row data-track-id="([^"]+)"/g)].map((match) => match[1]),
    album.trackIds,
  );
});

test('all catalog artwork and previews exist, and album art stays under 2 MB', () => {
  for (const track of tracks) {
    const preview = new URL(`../public${track.previewUrl}`, import.meta.url);
    for (const artworkUrl of [track.coverUrl, track.sleeveUrl, track.platterUrl]) {
      const artwork = readFileSync(new URL(`../public${artworkUrl}`, import.meta.url));
      assert.equal(artwork.subarray(0, 3).toString('hex'), 'ffd8ff');
    }
    assert.ok(statSync(preview).size > 10_000);
    assert.ok(track.downloadKey.endsWith('.mp3'));
    assert.match(catalogHtml, new RegExp(`data-track-preview="${track.id}"`));
  }
  const albumArt = new URL(`../public${album.coverUrl}`, import.meta.url);
  assert.ok(statSync(albumArt).size < 2 * 1024 * 1024);
});

test('each album track and the single have individual checkout controls', () => {
  const listedTrackIds = [...catalogHtml.matchAll(/data-track-buy="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(listedTrackIds, tracks.map((track) => track.id));
  for (const track of tracks) {
    assert.ok(track.stripeProductId?.startsWith('prod_') || track.stripeProductVariable);
    assert.ok(catalogHtml.includes(track.title));
  }
});

test('generated crate and order confirmation use decorative SVGs', () => {
  const { context, elements } = renderApp();
  const crate = elements.get('#room-crate').innerHTML;
  assert.equal((crate.match(/class="crate-indicator"><svg\b[^>]*aria-hidden="true"/g) || []).length, products.length);
  assert.match(crate, /aria-label="Explore .+ in the listening room"/);

  runInContext("showSuccess({ id: 'TEST', items: [{ id: 'way-home', quantity: 1 }], totals: { total: 2800 }, delivery: 'standard', date: '2026-01-01' })", context);
  const confirmation = elements.get('#dialog-content').innerHTML;
  assert.match(confirmation, /class="success-emblem" aria-hidden="true"><svg\b[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span><svg\b[^>]*aria-hidden="true"/);
  assert.match(confirmation, /GOOD SOUNDS ARE ON THE HORIZON/);
  assert.match(confirmation, /Download demo receipt/);
});
