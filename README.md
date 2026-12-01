# Human Rhythm Records

A responsive Human Rhythm Records site inspired by the supplied artwork: bold musician silhouettes, vivid color blocking, analog print texture, and the tactile ritual of playing a record. Quiet themes of release, refuge, and returning to yourself shape the copy without becoming overt.

## Run

```sh
npm install
npm run dev
```

```sh
npm test
npm run build
npm run preview
```

Vite prints the local URL. Home is served at `/` and the music catalog at `/catalog` in both development and preview, matching the deployed Worker routes. This is a vanilla JavaScript app. Google Fonts are optional; system fallbacks work offline.

## Continuous integration

GitHub Actions runs the Node.js test suite and production build on every push and pull request.

## Deployment

The GitHub Actions workflow does not deploy the site. To deploy the current local version to the Cloudflare Worker, install dependencies once with `npm install`, sign in to the Cloudflare account if needed, then run:

```sh
npm run deploy
```

After merging, make sure the local checkout contains the updated `main` branch before deploying. The Worker serves the site at its configured custom domain, `humanrhythmrecords.com`.

Cloudflare usage limits and charges may apply; see [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [R2 pricing](https://developers.cloudflare.com/r2/pricing/). Stripe processing fees also apply to purchases.

## Music catalog and Stripe checkout

The storefront landing page links to the separate `/catalog` marketplace. It offers “Field Pulling Mustard” by Jae Stae as a $1.99 single and “The Source” by Justin John as five individually purchasable $1.99 tracks or a $6.99 full-album purchase. A paid album checkout unlocks separate verified downloads for all five MP3s.

Every song has a public 30-second preview encoded from the beginning of its original. Full MP3s are served from the private Cloudflare R2 bucket only after Stripe confirms payment.

Checkout uses standard Stripe payments, with Managed Payments disabled for the session even if enabled by default on the account. This integration does not calculate tax.

Returning from Stripe with the browser's Back button restores purchase buttons and clears the pending-checkout message, including when the catalog is restored from the browser's back-forward cache.

To enable live checkout and downloads:

1. Upload the original MP3s to the private R2 bucket `human-rhythm-records-audio` using the object keys in `src/track.js`:

   ```sh
   npx wrangler r2 object put human-rhythm-records-audio/no-fear-justin-john.mp3 --file "/path/to/No Fear - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/when-justin-john.mp3 --file "/path/to/When - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/who-justin-john.mp3 --file "/path/to/Who - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/back-to-the-source-justin-john.mp3 --file "/path/to/Back to the Source - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/dear-paul-justin-john.mp3 --file "/path/to/Dear Paul - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/field-pulling-mustard.mp3 --file "/path/to/Field Pulling Mustard - Jae Stae.mp3" --remote
   ```

2. The Stripe Product IDs in `src/track.js` map all items. Name each Stripe product `Title - Artist`, for example `No Fear - Justin John` or `The Source - Justin John`. Each track's active default price must be a one-time $1.99 USD price. “The Source” must have an active one-time $6.99 USD default price. “Field Pulling Mustard” uses the configured Price ID instead of the default price.
3. The root `wrangler.toml` binds the bucket as `AUDIO_BUCKET` for the Worker. Set `STRIPE_SECRET_KEY` as a Worker secret (or with `npx wrangler secret put STRIPE_SECRET_KEY`); do not put it in source control or client-side code.
4. [Deploy the Worker and assets](#deployment). The local Vite server serves `/catalog`, but checkout and download endpoints require the Worker runtime.

After payment, buyers return to `/catalog` to download their purchased track or each of the five album MP3s. This implementation does not send download links by email; buyers must retain the return-page URL to download again.

The original MP3s are intentionally kept out of the public build. Preview clips and supplied song artwork are public. The generated “The Source” album cover is optimized to stay under 2 MB.

## License

Copyright (c) 2026 Isaiah Yoon. All rights reserved. No permission is granted to use, copy, modify, or distribute this project or its associated materials without prior written permission from Isaiah Yoon. See [LICENSE](./LICENSE).

## Saved vinyl storefront

The previous fictional vinyl-shop demo is preserved in `archive/vinyl-storefront.html`, with its existing `src/main.js`, `src/catalog.js`, and `src/shop.js`. It is not included in the production site. To restore it for future development, replace the root `index.html` with the archived HTML; it uses the same stylesheet and public assets. Its checkout and newsletter are demos, not live services.
