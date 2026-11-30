import { album as originalAlbum, albums, track as originalTrack, tracks } from '../../src/track.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  },
});

export async function onRequestPost({ request, env }, catalog = tracks, albumCatalog = albums) {
  const url = new URL(request.url);
  const trackId = url.searchParams.get('track');
  const albumId = url.searchParams.get('album');
  if (trackId && albumId) return json({ error: 'Choose one track or album for checkout.' }, 400);

  const selectedAlbum = albumId
    ? albumCatalog.find((item) => item.id === albumId)
    : null;
  const selectedTrack = trackId
    ? catalog.find((item) => item.id === trackId)
    : !albumId ? originalTrack : null;
  const item = selectedAlbum || selectedTrack;
  if (!item) return json({ error: 'This music is not available.' }, 404);
  if (!env.STRIPE_SECRET_KEY || !env.AUDIO_BUCKET) {
    return json({ error: 'Stripe checkout is not configured yet.' }, 503);
  }

  const albumTracks = selectedAlbum
    ? selectedAlbum.trackIds.map((id) => catalog.find((track) => track.id === id))
    : [selectedTrack];
  if (albumTracks.some((track) => !track)) {
    console.error(`The album is missing a track mapping: ${item.id}`);
    return json({ error: 'The album is temporarily unavailable for purchase.' }, 503);
  }

  let audioObjects;
  try {
    audioObjects = await Promise.all(albumTracks.map((track) => env.AUDIO_BUCKET.head(track.downloadKey)));
  } catch (error) {
    console.error(`Could not check the private audio for ${item.id}:`, error);
    return json({ error: 'The music is temporarily unavailable for purchase.' }, 503);
  }
  const missingAudio = albumTracks.find((track, index) => !audioObjects[index] && track);
  if (missingAudio) {
    console.error(`The private audio object is missing: ${missingAudio.downloadKey}`);
    return json({ error: 'The music is temporarily unavailable for purchase.' }, 503);
  }

  const stripeProductId = item.stripeProductId
    || (item.stripeProductVariable && env[item.stripeProductVariable]);
  const priceId = item.stripePriceId
    || (item.stripePriceVariable && env[item.stripePriceVariable]);
  if (!priceId && !stripeProductId) {
    console.error(`The Stripe product is not configured for ${item.id}.`);
    return json({ error: 'Stripe checkout is not configured for this item yet.' }, 503);
  }

  let priceResponse;
  try {
    priceResponse = await fetch(
      priceId
        ? `https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}?expand[]=product`
        : `https://api.stripe.com/v1/products/${encodeURIComponent(stripeProductId)}?expand[]=default_price`,
      { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } },
    );
  } catch (error) {
    console.error('Stripe price verification failed:', error);
    return json({ error: 'Stripe checkout is temporarily unavailable.' }, 502);
  }

  let price;
  try {
    price = await priceResponse.json();
  } catch (error) {
    console.error('Stripe returned an invalid price response:', error);
    return json({ error: 'Stripe checkout is temporarily unavailable.' }, 502);
  }

  const product = priceId ? price.product : price;
  const selectedPrice = priceId ? price : price.default_price;
  const isExpectedPrice = product?.active === true
    && product.id === stripeProductId
    && product.name === `${item.title} - ${item.artist}`
    && selectedPrice?.active === true
    && typeof selectedPrice.id === 'string'
    && selectedPrice.id.startsWith('price_')
    && selectedPrice.currency === item.currency
    && selectedPrice.unit_amount === item.unitAmount
    && !selectedPrice.recurring;
  if (!priceResponse.ok || !isExpectedPrice) {
    console.error('Stripe price is missing or does not match the catalog item:', priceResponse.status);
    return json({
      error: `Stripe must have an active ${item.priceLabel} ${item.currency.toUpperCase()} one-time price for this item.`,
    }, 503);
  }

  const purchaseType = selectedAlbum ? 'album' : 'track';
  const purchaseParam = selectedAlbum
    ? `album=${encodeURIComponent(item.id)}`
    : `track=${encodeURIComponent(item.id)}`;
  const origin = url.origin;
  const form = new URLSearchParams({
    mode: 'payment',
    'managed_payments[enabled]': 'false',
    success_url: `${origin}/catalog/?purchase=success&${purchaseParam}&session_id={CHECKOUT_SESSION_ID}#downloads`,
    cancel_url: `${origin}/catalog/?purchase=cancelled&${purchaseParam}#catalog`,
    'line_items[0][quantity]': '1',
    'line_items[0][price]': selectedPrice.id,
    'metadata[product_id]': item.id,
    'metadata[purchase_type]': purchaseType,
  });

  let stripeResponse;
  try {
    stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
    });
  } catch (error) {
    console.error('Stripe checkout request failed:', error);
    return json({ error: 'Stripe checkout is temporarily unavailable.' }, 502);
  }

  let session;
  try {
    session = await stripeResponse.json();
  } catch (error) {
    console.error('Stripe returned an invalid checkout response:', error);
    return json({ error: 'Stripe checkout is temporarily unavailable.' }, 502);
  }

  if (!stripeResponse.ok || typeof session.url !== 'string'
    || !session.url.startsWith('https://checkout.stripe.com/')) {
    console.error('Stripe could not create a checkout session:', stripeResponse.status);
    return json({ error: 'Stripe checkout is temporarily unavailable.' }, 502);
  }

  return json({ url: session.url });
}
