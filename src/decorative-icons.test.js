import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { products, coverUrl } from './catalog.js';
import { tracks } from './track.js';
import { money, findProduct, totals, validateCart, filterProducts } from './shop.js';

const html = readFileSync(new URL('../archive/vinyl-storefront.html', import.meta.url), 'utf8');
const singleHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const single = readFileSync(new URL('./single.js', import.meta.url), 'utf8');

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

test('storefront identity and new artwork accents belong to Human Rhythm Records', () => {
  assert.match(singleHtml, /<title>Human Rhythm Records/);
  assert.match(singleHtml, /aria-label="Human Rhythm Records home"/);
  assert.match(singleHtml, /\/images\/hrr\/hrr-logo\.png/);
  assert.doesNotMatch(singleHtml, /class="hero-record"/);
  assert.equal((singleHtml.match(/\/images\/painted-musicians\/[^"]+\.webp/g) || []).length, 8);
  for (const section of ['hero', 'room', 'story']) {
    assert.match(singleHtml, new RegExp(`class="art-wash ${section}-wash" aria-hidden="true"`));
  }
  assert.doesNotMatch(singleHtml, /class="studio-roll"/);
  assert.match(singleHtml, /\/images\/hrr\/groove-gospel-orchestra\.png/);
  assert.doesNotMatch(singleHtml, /Jasa|jasas-records/i);
  assert.doesNotMatch(singleHtml, /Psalm 32/i);
});

test('social cards use the same accessible, correctly sized preview image', () => {
  const ogImage = singleHtml.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  const twitterImage = singleHtml.match(/<meta name="twitter:image" content="([^"]+)"/)?.[1];
  assert.ok(ogImage);
  assert.equal(twitterImage, ogImage);
  const imageUrl = new URL(ogImage);
  assert.equal(imageUrl.protocol, 'https:');
  assert.equal(imageUrl.hostname, 'humanrhythmrecords.com');
  assert.match(imageUrl.pathname, /^\/images\/[^/]+\.png$/);
  const image = readFileSync(new URL(`../public${imageUrl.pathname}`, import.meta.url));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const width = Number(singleHtml.match(/<meta property="og:image:width" content="(\d+)"/)?.[1]);
  const height = Number(singleHtml.match(/<meta property="og:image:height" content="(\d+)"/)?.[1]);
  assert.equal(image.readUInt32BE(16), width);
  assert.equal(image.readUInt32BE(20), height);
  assert.match(singleHtml, /<meta property="og:image:alt" content="[^"]+"/);
  assert.match(singleHtml, /<meta name="twitter:image:alt" content="[^"]+"/);
});

test('single track offers a preview and a Stripe-priced MP3 download', () => {
  assert.match(singleHtml, /Field Pulling<br \/>Mustard/);
  assert.match(singleHtml, /Jae Stae/);
  assert.match(singleHtml, /Play 30-second preview/);
  assert.match(singleHtml, /Buy MP3 · \$1\.99/);
  assert.match(singleHtml, /\/audio\/field-pulling-mustard-preview\.mp3/);
  assert.doesNotMatch(singleHtml, /The Long Way Home|shopping bag|free U\.S\. shipping/i);
});

test('each mapped single has a listening-room checkout control', () => {
  const listedTrackIds = [...singleHtml.matchAll(/data-track-buy="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(listedTrackIds, tracks.map((track) => track.id));
  for (const track of tracks) {
    assert.ok(track.stripeProductId.startsWith('prod_'));
    assert.ok(track.downloadKey.endsWith('.mp3'));
    assert.ok(singleHtml.includes(track.title));
  }
});

test('platter and sleeve views remain mutually exclusive', () => {
  const controls = new Map();
  const element = () => ({
    dataset: {},
    classList: { toggle() {} },
    addEventListener() {},
    setAttribute() {},
    toggleAttribute() {},
  });
  const buttons = ['platter', 'sleeve'].map((view) => ({
    dataset: { view },
    classList: { toggle(_name, active) { this.active = active; } },
    setAttribute(_name, value) { this.pressed = value; },
    addEventListener(_name, listener) { this.click = listener; },
  }));
  const parts = ['platter', 'platter', 'sleeve'].map((view) => ({
    dataset: { deckPart: view },
    toggleAttribute(_name, hidden) { this.hidden = hidden; },
  }));
  const document = {
    querySelector(selector) {
      if (!controls.has(selector)) controls.set(selector, element());
      return controls.get(selector);
    },
    querySelectorAll(selector) {
      if (selector === '[data-view]') return buttons;
      if (selector === '[data-deck-part]') return parts;
      return [];
    },
  };
  runInContext(single.replace(/^import .*;\n/gm, ''), createContext({
    document,
    window: { location: { search: '' } },
    URLSearchParams,
  }));
  buttons[1].click();
  assert.deepEqual(parts.map((part) => part.hidden), [true, true, false]);
  assert.deepEqual(buttons.map((button) => button.pressed), ['false', 'true']);
  buttons[0].click();
  assert.deepEqual(parts.map((part) => part.hidden), [false, false, true]);
  assert.deepEqual(buttons.map((button) => button.pressed), ['true', 'false']);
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
