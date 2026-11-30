import { track as originalTrack, tracks } from '../../src/track.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  },
});

export async function onRequestPost({ request, env }, catalog = tracks) {
  const trackId = new URL(request.url).searchParams.get('track') || originalTrack.id;
  const track = catalog.find((item) => item.id === trackId);
  if (!track) return json({ error: 'This track is not available.' }, 404);
  const priceId = track.stripePriceId || (track.stripePriceVariable && env[track.stripePriceVariable]);
  if (!env.STRIPE_SECRET_KEY || (!priceId && !track.stripeProductId) || !env.AUDIO_BUCKET) {
    return json({ error: 'Stripe checkout is not configured yet.' }, 503);
  }

  let audio;
  try {
    audio = await env.AUDIO_BUCKET.head(track.downloadKey);
  } catch (error) {
    console.error('Could not check the private audio object:', error);
    return json({ error: 'The track is temporarily unavailable for purchase.' }, 503);
  }
  if (!audio) {
    console.error(`The private audio object is missing: ${track.downloadKey}`);
    return json({ error: 'The track is temporarily unavailable for purchase.' }, 503);
  }

  let priceResponse;
  try {
    priceResponse = await fetch(
      priceId
        ? `https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}?expand[]=product`
        : `https://api.stripe.com/v1/products/${encodeURIComponent(track.stripeProductId)}?expand[]=default_price`,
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
    && product.id === track.stripeProductId
    && product.name === track.title
    && selectedPrice?.active === true
    && typeof selectedPrice.id === 'string'
    && selectedPrice.id.startsWith('price_')
    && selectedPrice.currency === track.currency
    && selectedPrice.unit_amount === track.unitAmount
    && !selectedPrice.recurring;
  if (!priceResponse.ok || !isExpectedPrice) {
    console.error('Stripe price is missing or does not match the track:', priceResponse.status);
    return json({ error: `The Stripe price must be an active ${track.priceLabel} ${track.currency.toUpperCase()} one-time price for this track.` }, 503);
  }

  const selectedPriceId = selectedPrice.id;
  const origin = new URL(request.url).origin;
  const form = new URLSearchParams({
    mode: 'payment',
    'managed_payments[enabled]': 'false',
    success_url: `${origin}/?purchase=success&track=${encodeURIComponent(track.id)}&session_id={CHECKOUT_SESSION_ID}#listening-room`,
    cancel_url: `${origin}/?purchase=cancelled&track=${encodeURIComponent(track.id)}#listening-room`,
    'line_items[0][quantity]': '1',
    'line_items[0][price]': selectedPriceId,
    'metadata[product_id]': track.id,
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
