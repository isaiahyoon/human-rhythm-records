import test from 'node:test';
import assert from 'node:assert/strict';
import { album, tracks } from '../../src/track.js';
import { onRequestPost } from './create-checkout-session.js';
import { onRequestGet } from './download.js';

test('checkout creates a fixed-price Stripe session for the track', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let requestBody;
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) {
      return Response.json({
        id: 'price_123',
        active: true,
        currency: 'usd',
        unit_amount: 199,
        product: {
          id: 'prod_VhFgOlWywWi82J',
          active: true,
          name: 'Field Pulling Mustard - Jae Stae',
        },
      });
    }
    requestBody = new URLSearchParams(options.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/test' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session', { method: 'POST' }),
      env: { STRIPE_SECRET_KEY: 'sk_test_example', STRIPE_PRICE_ID: 'price_123', AUDIO_BUCKET: { async head() { return {}; } } },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { url: 'https://checkout.stripe.com/c/pay/test' });
    assert.match(calls[0], /\/v1\/prices\/price_123\?expand\[\]=product$/);
    assert.equal(requestBody.get('line_items[0][price]'), 'price_123');
    assert.equal(requestBody.get('metadata[product_id]'), 'field-pulling-mustard');
    assert.equal(requestBody.get('managed_payments[enabled]'), 'false');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout uses the selected Stripe product default price', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let requestBody;
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) {
      return Response.json({
        id: 'prod_Vj0dQ9APBF7m7m',
        active: true,
        name: 'No Fear - Justin John',
        default_price: {
          id: 'price_no_fear',
          active: true,
          currency: 'usd',
          unit_amount: 199,
        },
      });
    }
    requestBody = new URLSearchParams(options.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/no-fear' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?track=no-fear', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async head(key) { assert.equal(key, 'no-fear-justin-john.mp3'); return {}; } },
      },
    });
    assert.equal(response.status, 200);
    assert.match(calls[0], /\/v1\/products\/prod_Vj0dQ9APBF7m7m\?expand\[\]=default_price$/);
    assert.equal(requestBody.get('line_items[0][price]'), 'price_no_fear');
    assert.equal(requestBody.get('metadata[product_id]'), 'no-fear');
    assert.match(requestBody.get('success_url'), /track=no-fear/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout validates the album price and confirms all five audio objects exist', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const checkedAudioKeys = [];
  let requestBody;
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) {
      return Response.json({
        id: 'prod_Vj5bNzo5b71we8',
        active: true,
        name: 'The Source - Justin John',
        default_price: {
          id: 'price_the_source',
          active: true,
          currency: 'usd',
          unit_amount: 799,
        },
      });
    }
    requestBody = new URLSearchParams(options.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/the-source' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?album=the-source', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: {
          async head(key) {
            checkedAudioKeys.push(key);
            return {};
          },
        },
      },
    });
    assert.equal(response.status, 200);
    assert.equal(new Set(checkedAudioKeys).size, 5);
    assert.equal(requestBody.get('line_items[0][price]'), 'price_the_source');
    assert.equal(requestBody.get('metadata[product_id]'), album.id);
    assert.equal(requestBody.get('metadata[purchase_type]'), 'album');
    assert.match(requestBody.get('success_url'), /album=the-source/);
    assert.match(requestBody.get('success_url'), /\/catalog\//);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout uses the mapped Dear Paul Stripe product', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let requestBody;
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) {
      return Response.json({
        id: 'prod_Vj2jbqoxb5Lb3n',
        active: true,
        name: 'Dear Paul - Justin John',
        default_price: {
          id: 'price_dear_paul',
          active: true,
          currency: 'usd',
          unit_amount: 199,
        },
      });
    }
    requestBody = new URLSearchParams(options.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/dear-paul' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?track=dear-paul', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async head() { return {}; } },
      },
    });
    assert.equal(response.status, 200);
    assert.match(calls[0], /\/v1\/products\/prod_Vj2jbqoxb5Lb3n\?/);
    assert.equal(requestBody.get('line_items[0][price]'), 'price_dear_paul');
    assert.equal(requestBody.get('metadata[product_id]'), 'dear-paul');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout uses the mapped Back to the Source Stripe product', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let requestBody;
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) {
      return Response.json({
        id: 'prod_Vj149Gr7AfqPXJ',
        active: true,
        name: 'Back to the Source - Justin John',
        default_price: {
          id: 'price_back_to_the_source',
          active: true,
          currency: 'usd',
          unit_amount: 199,
        },
      });
    }
    requestBody = new URLSearchParams(options.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/back-to-the-source' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?track=back-to-the-source', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async head() { return {}; } },
      },
    });
    assert.equal(response.status, 200);
    assert.match(calls[0], /\/v1\/products\/prod_Vj149Gr7AfqPXJ\?/);
    assert.equal(requestBody.get('line_items[0][price]'), 'price_back_to_the_source');
    assert.equal(requestBody.get('metadata[product_id]'), 'back-to-the-source');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('album checkout cannot charge while one album MP3 is missing', async () => {
  const originalFetch = globalThis.fetch;
  let stripeCalled = false;
  globalThis.fetch = async () => {
    stripeCalled = true;
    throw new Error('Stripe should not be called');
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?album=the-source', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: {
          async head(key) {
            return key === 'dear-paul-justin-john.mp3' ? null : {};
          },
        },
      },
    });
    assert.equal(response.status, 503);
    assert.equal(stripeCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout rejects a Stripe product that does not match the selected track', async () => {
  const originalFetch = globalThis.fetch;
  let sessionCreated = false;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/v1/products/')) {
      return Response.json({
        id: 'prod_wrong',
        active: true,
        name: 'No Fear - Justin John',
        default_price: {
          id: 'price_wrong',
          active: true,
          currency: 'usd',
          unit_amount: 199,
        },
      });
    }
    sessionCreated = true;
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/no-fear' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?track=no-fear', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async head() { return {}; } },
      },
    });
    assert.equal(response.status, 503);
    assert.equal(sessionCreated, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout rejects a Stripe product name without the artist', async () => {
  const originalFetch = globalThis.fetch;
  let sessionCreated = false;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/v1/products/')) {
      return Response.json({
        id: 'prod_Vj0dQ9APBF7m7m',
        active: true,
        name: 'No Fear',
        default_price: {
          id: 'price_no_fear',
          active: true,
          currency: 'usd',
          unit_amount: 199,
        },
      });
    }
    sessionCreated = true;
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/no-fear' });
  };

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session?track=no-fear', { method: 'POST' }),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async head() { return {}; } },
      },
    });
    assert.equal(response.status, 503);
    assert.equal(sessionCreated, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout rejects a Stripe price that does not match the displayed price', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    active: true,
    currency: 'usd',
    unit_amount: 499,
    product: {
      id: 'prod_VhFgOlWywWi82J',
      active: true,
      name: 'Field Pulling Mustard - Jae Stae',
    },
  });

  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session', { method: 'POST' }),
      env: { STRIPE_SECRET_KEY: 'sk_test_example', STRIPE_PRICE_ID: 'price_123', AUDIO_BUCKET: { async head() { return {}; } } },
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /active \$1\.99 USD/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkout cannot charge for a missing audio object', async () => {
  const originalFetch = globalThis.fetch;
  let stripeCalled = false;
  globalThis.fetch = async () => { stripeCalled = true; throw new Error('Stripe should not be called'); };
  try {
    const response = await onRequestPost({
      request: new Request('https://records.example/api/create-checkout-session', { method: 'POST' }),
      env: { STRIPE_SECRET_KEY: 'sk_test_example', STRIPE_PRICE_ID: 'price_123', AUDIO_BUCKET: { async head() { return null; } } },
    });
    assert.equal(response.status, 503);
    assert.equal(stripeCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

for (const track of tracks) {
  test(`download serves the paid ${track.title} MP3 from its mapped private object`, async () => {
    const originalFetch = globalThis.fetch;
    let bucketReads = 0;
    globalThis.fetch = async () => Response.json({
      mode: 'payment',
      payment_status: 'paid',
      currency: track.currency,
      amount_total: track.unitAmount,
      metadata: { product_id: track.id },
    });

    try {
      const response = await onRequestGet({
        request: new Request('https://records.example/api/download?session_id=cs_test_abc123'),
        env: {
          STRIPE_SECRET_KEY: 'sk_test_example',
          AUDIO_BUCKET: {
            async get(key) {
              bucketReads += 1;
              assert.equal(key, track.downloadKey);
              return { body: new Blob(['private audio']).stream(), size: 12 };
            },
          },
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Type'), 'audio/mpeg');
      assert.equal(response.headers.get('Content-Disposition'), `attachment; filename="${track.downloadFilename}"`);
      assert.equal(await response.text(), 'private audio');
      assert.equal(bucketReads, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}

for (const trackId of album.trackIds) {
  const albumTrack = tracks.find((track) => track.id === trackId);
  test(`album purchase entitles the buyer to ${albumTrack.title}`, async () => {
    const originalFetch = globalThis.fetch;
    let bucketReads = 0;
    globalThis.fetch = async () => Response.json({
      mode: 'payment',
      payment_status: 'paid',
      currency: album.currency,
      amount_total: album.unitAmount,
      metadata: { product_id: album.id, purchase_type: 'album' },
    });

    try {
      const response = await onRequestGet({
        request: new Request(`https://records.example/api/download?session_id=cs_test_album&track=${albumTrack.id}`),
        env: {
          STRIPE_SECRET_KEY: 'sk_test_example',
          AUDIO_BUCKET: {
            async get(key) {
              bucketReads += 1;
              assert.equal(key, albumTrack.downloadKey);
              return { body: new Blob(['private album track']).stream(), size: 19 };
            },
          },
        },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Disposition'), `attachment; filename="${albumTrack.downloadFilename}"`);
      assert.equal(await response.text(), 'private album track');
      assert.equal(bucketReads, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}

test('album purchase cannot download a track outside The Source', async () => {
  const originalFetch = globalThis.fetch;
  let bucketReads = 0;
  globalThis.fetch = async () => Response.json({
    mode: 'payment',
    payment_status: 'paid',
    currency: album.currency,
    amount_total: album.unitAmount,
    metadata: { product_id: album.id, purchase_type: 'album' },
  });

  try {
    const response = await onRequestGet({
      request: new Request('https://records.example/api/download?session_id=cs_test_album&track=field-pulling-mustard'),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async get() { bucketReads += 1; return null; } },
      },
    });
    assert.equal(response.status, 403);
    assert.equal(bucketReads, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('download does not read the private MP3 for unpaid sessions', async () => {
  const originalFetch = globalThis.fetch;
  let bucketReads = 0;
  globalThis.fetch = async () => Response.json({
    mode: 'payment',
    payment_status: 'unpaid',
    currency: 'usd',
    amount_total: 199,
    metadata: { product_id: 'field-pulling-mustard' },
  });

  try {
    const response = await onRequestGet({
      request: new Request('https://records.example/api/download?session_id=cs_test_abc123'),
      env: {
        STRIPE_SECRET_KEY: 'sk_test_example',
        AUDIO_BUCKET: { async get() { bucketReads += 1; return null; } },
      },
    });
    assert.equal(response.status, 403);
    assert.equal(bucketReads, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
