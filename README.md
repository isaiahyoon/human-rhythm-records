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

Vite prints the local URL. This is a vanilla JavaScript app. Google Fonts are optional; system fallbacks work offline.

## Continuous integration

GitHub Actions runs the Node.js test suite and production build on every push and pull request.

## Deployment

The GitHub Actions workflow does not deploy the site. To deploy the current local version to the Cloudflare Worker, install dependencies once with `npm install`, sign in to the Cloudflare account if needed, then run:

```sh
npm run deploy
```

After merging, make sure the local checkout contains the updated `main` branch before deploying. The Worker serves the site at its configured custom domain, `humanrhythmrecords.com`.

Cloudflare usage limits and charges may apply; see [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [R2 pricing](https://developers.cloudflare.com/r2/pricing/). Stripe processing fees also apply to purchases.

## Listening room and Stripe checkout

The listening room offers “No Fear,” “When,” and “Who” by Justin John, plus “Field Pulling Mustard” by Jae Stae. A 30-second preview of “Field Pulling Mustard” is public; full MP3s are served from a private Cloudflare R2 bucket only after the Stripe Checkout session is verified as paid. Each checkout is USD $1.99.

Checkout uses standard Stripe payments, with Managed Payments disabled for the session even if enabled by default on the account. This integration does not calculate tax.

To enable live checkout and downloads:

1. Upload the original MP3s to the private R2 bucket `human-rhythm-records-audio` using the object keys in `src/track.js`:

   ```sh
   npx wrangler r2 object put human-rhythm-records-audio/no-fear-justin-john.mp3 --file "/path/to/No Fear - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/when-justin-john.mp3 --file "/path/to/When - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/who-justin-john.mp3 --file "/path/to/Who - Justin John.mp3" --remote
   npx wrangler r2 object put human-rhythm-records-audio/field-pulling-mustard.mp3 --file "/path/to/Field Pulling Mustard - Jae Stae.mp3" --remote
   ```

2. The Stripe Product IDs in `src/track.js` map each checkout to its song. “Field Pulling Mustard” uses the configured active Price ID; the other tracks use their Stripe product’s active default price. Each must be an active $1.99 USD one-time price.
3. The root `wrangler.toml` binds the bucket as `AUDIO_BUCKET` for the Worker.
4. Add `STRIPE_SECRET_KEY` as a secret in the Cloudflare Worker settings (or with `npx wrangler secret put STRIPE_SECRET_KEY`). Do not put the key in source control or client-side code.
5. [Deploy the Worker and assets](#deployment). The local Vite server does not run the Worker, so checkout and download endpoints require the Worker runtime.

After payment, the buyer returns to a page with the download button. This implementation does not send download links by email; buyers must retain the return-page URL to download again.

The preview file is generated from the supplied MP3 at `public/audio/field-pulling-mustard-preview.mp3`; the full original audio is intentionally not stored in the public build. The supplied HRR artwork remains in `public/images/hrr/`.

## License

Copyright (c) 2026 Isaiah Yoon. All rights reserved. No permission is granted to use, copy, modify, or distribute this project or its associated materials without prior written permission from Isaiah Yoon. See [LICENSE](./LICENSE).

## Saved vinyl storefront

The previous fictional vinyl-shop demo is preserved in `archive/vinyl-storefront.html`, with its existing `src/main.js`, `src/catalog.js`, and `src/shop.js`. It is not included in the production site. To restore it for future development, replace the root `index.html` with the archived HTML; it uses the same stylesheet and public assets. Its checkout and newsletter are demos, not live services.
