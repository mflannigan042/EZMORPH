# Web payments (Stripe)

The web app sells the three paid plans (Pro, Ultimate, Max; all monthly, no free trial) through Stripe Checkout with **Managed Payments** turned on. Stripe is the merchant of record, so it calculates and pays sales tax, screens fraud, handles disputes and sends receipts. iPhone and Android purchases will go through Apple and Google with RevenueCat instead (store rules).

## How it works

```
Plans screen (web) ──createCheckoutSession──▶ Cloud Function ──▶ Stripe Checkout page
                                                              │ customer pays
Stripe ──webhook──▶ stripeWebhook (Cloud Function) ──▶ Firestore entitlements/{uid}
                                                              │ live listener
App unlocks the plan ◀─────────────────────────────────────────────┘
Settings ▶ Manage subscription ──createPortalSession──▶ Stripe Customer Portal
```

| Piece | Where |
| --- | --- |
| Cloud Functions (`createCheckoutSession`, `createPortalSession`, `stripeWebhook`) | `functions/src/` |
| Plan the app reads (`pro` = has any paid plan, `plan` = pro / ultimate / max) | Firestore `entitlements/{uid}` (users can read only their own; only functions write) |
| Stripe customer link | Firestore `billing/{uid}` (server only) |
| Security rules | `firestore.rules` |
| App side | `src/lib/billing/` (`index.web.ts` is Stripe; `index.ts` is RevenueCat for phones, see [android-billing.md](android-billing.md)) |

Plans are found by price **lookup key**, so test and live mode need no code changes:

| Plan | Lookup key | Price |
| --- | --- | --- |
| Plan | Lookup key | Price | AI edits a month | At once |
| --- | --- | --- | --- | --- |
| Pro | `ezmorph_pro_monthly` | $39.99 / month | 60 | 2 |
| Ultimate | `ezmorph_ultimate_monthly` | $59 / month | 150 | 4 |
| Max | `ezmorph_max_monthly` | $259 / month | 500 | 8 |

Free ($0) has no Stripe price: signed-in people with no subscription have no `entitlements/{uid}` access and no AI tools. There is no trial, yearly or lifetime price any more. The limits are enforced by `aiEdit` and `upscaleImage` (`functions/src/plans.ts`, `aiRules.ts`).

Prices are tax-exclusive; Managed Payments adds sales tax at checkout. Someone who already has a paid plan can't start a second subscription in Checkout (the function refuses); they change plan in the Customer Portal.

### Moving from the old prices (sandbox done; live still to do)

The earlier test setup had one product with prices `ezmorph_monthly`, `ezmorph_yearly` and `ezmorph_lifetime`. The code no longer looks for those. In the Stripe dashboard (test mode first, then live):

1. Create three recurring monthly prices in USD, **tax-exclusive**, on a product with an eligible tax code, with the lookup keys `ezmorph_pro_monthly` ($39.99), `ezmorph_ultimate_monthly` ($59) and `ezmorph_max_monthly` ($259). Name the products Pro, Ultimate and Max (or one product "EZMorph" with three prices).
2. Archive the old three prices (or transfer their lookup keys away) so they can't be sold.
3. Customer Portal settings: turn on "Customers can switch plans" and list all three new prices, so Manage subscription is where Pro, Ultimate and Max upgrade and downgrade. Proration is Stripe's setting; choose what you want.
4. Redeploy the functions (below). Until you do, the deployed functions still run the old code and old lookup keys.

The old product (EZMorph Pro, with the Monthly, Yearly and Lifetime prices) is still active in the sandbox; the code ignores it, and archiving it is optional. The portal does not list it, so nobody can switch onto it. None of this exists in live mode yet (see the live-mode steps below). An old test subscription on a retired price still counts as a paid plan, with the Pro limits (`plan` is empty).

## One-time setup (test mode)

Already done in the Stripe sandbox ("EZMORPH app sandbox", test mode): three products (EZMorph Pro, EZMorph Ultimate, EZMorph Max, tax code `txcd_10103100`) with one monthly tax-exclusive USD price each, lookup keys `ezmorph_pro_monthly` $39.99, `ezmorph_ultimate_monthly` $59 and `ezmorph_max_monthly` $259; the default Customer Portal configuration with plan switching on for those three prices (prices only, no quantity changes; upgrades are charged straight away, downgrades wait for the period end; cancelling stays at period end); and a webhook endpoint pointing at
`https://us-central1-ezmorph-a56a4.cloudfunctions.net/stripeWebhook`.

Still to do in Firebase (project `ezmorph-a56a4`):

1. **Blaze plan.** Cloud Functions need it. Set a budget alert (for example $10) under Billing.
2. **Firestore.** Firebase console → Build → Firestore Database → Create database → Production mode → location `nam5 (United States)`.
3. **Deploy** from Google Cloud Shell (a terminal in your browser, nothing to install). Open
   https://console.cloud.google.com/?cloudshell=true&project=ezmorph-a56a4 and run:

   ```bash
   git clone https://github.com/mflannigan042/EZMORPH.git && cd EZMORPH
   npm --prefix functions ci
   npx firebase-tools login --no-localhost
   npx firebase-tools functions:secrets:set STRIPE_SECRET_KEY --project ezmorph-a56a4
   npx firebase-tools functions:secrets:set STRIPE_WEBHOOK_SECRET --project ezmorph-a56a4
   npx firebase-tools functions:secrets:set REVENUECAT_API_KEY --project ezmorph-a56a4
   npx firebase-tools functions:secrets:set REVENUECAT_WEBHOOK_AUTH --project ezmorph-a56a4
   cat > functions/.env <<'E'
   WEB_ORIGINS=http://localhost:8081,https://ezmorph.app,https://www.ezmorph.app,https://ezmorph-a56a4.web.app,https://ezmorph-a56a4.firebaseapp.com
   AI_MODEL=gemini-nano-banana-3
   UPSCALE_MODEL=imagen-4.0-upscale-preview
   VERTEX_LOCATION=us-central1
   UPSCALE_ENABLED=true
   APP_CHECK=log
   E
   npx firebase-tools deploy --only functions,firestore --project ezmorph-a56a4
   ```

   Lessons from the first deploy (19 December 2026):
   - Run every command from inside the `EZMORPH` folder. From the home folder the CLI says "No currently active project", and `firebase init` is the wrong command.
   - `login --no-localhost` says "Already logged in" in Cloud Shell and shows no link; that is fine.
   - **All four secrets must exist before the deploy**, or it stops on a prompt. The two RevenueCat ones are needed because `revenuecatWebhook`, `syncPlayEntitlement` and `deleteAccount` read them. Do not use a placeholder for `REVENUECAT_API_KEY`: `deleteAccount` would call RevenueCat with it and every account deletion would fail. Only an empty value is skipped.
   - **Put the non-secret settings in `functions/.env` (the block above) before deploying.** Without them the CLI asks for each one (`WEB_ORIGINS`, `AI_MODEL`, and so on), and in Cloud Shell those prompts ended in "An unexpected error has occurred". The file stays in Cloud Shell and holds no secrets; there is nothing to commit.
   - The first deploy enables several APIs by itself ("missing required API… Enabling now") and sets a container-image cleanup policy; answer `1` day when asked.
   - On a first deploy one function can fail with HTTP 409 "Could not create bucket gcf-v2-sources-…" (several functions create the same build bucket at once). On 19 December `upscaleImage` was the one; deploying it alone (`--only functions:upscaleImage`) worked.

   - `STRIPE_SECRET_KEY`: paste the **test** secret key (Stripe Dashboard → Developers → API keys, starts with `sk_test_`).
   - `STRIPE_WEBHOOK_SECRET`: Stripe Dashboard → Developers → Webhooks → the EZMorph endpoint → **Reveal** signing secret (starts with `whsec_`).
   - AI edits need no key. `aiEdit` calls Gemini on Google Cloud (`aiplatform.googleapis.com`, location `global`) as the function's own service account, billed to the Firebase project. Do steps 1 and 2 of "Enlarge photos (Vertex AI)" below once; they cover both. The image model is `AI_MODEL` (default `gemini-nano-banana-3`).
   - Each prompt hides what you paste. Keys never go in the repo or in chat.
4. **Authorized domains.** Firebase console → Authentication → Settings → Authorized domains: the web app's domains must be listed. Add `ezmorph.app` and `www.ezmorph.app` (the defaults already cover `localhost`, `ezmorph-a56a4.web.app` and `ezmorph-a56a4.firebaseapp.com`).

Checkout only sends people back to these web addresses: `https://ezmorph.app`, `https://www.ezmorph.app`, `https://ezmorph-a56a4.web.app`, `https://ezmorph-a56a4.firebaseapp.com` and `http://localhost:8081`. To add another, change `WEB_ORIGINS` (set it in `functions/.env` and redeploy).

## Keeping AI costs under control

- **Test purchases get no AI.** While Stripe is in test mode anyone can "buy" a plan with the public test card. Only the accounts in `AI_TEST_USERS` can then use AI. It is a comma-separated list of Firebase user IDs (Firebase console, Authentication, Users, "User UID"), not emails: an email on a password account may not belong to the person. Keep it out of git (this repository is public) in `functions/.env.ezmorph-a56a4`, which is git-ignored and overrides `functions/.env`.
- **A daily total for everybody.** `AI_DAILY_LIMIT` in `functions/.env` (150, about $5 of pictures a day). Raise it as real customers arrive, or everybody's AI stops when it is reached. `0` turns AI off. It starts again at midnight UTC.
- After changing either one, deploy `functions:aiEdit,functions:upscaleImage`.

## Enlarge photos (Vertex AI)

The Enlarge tool in the AI tab calls Google's Imagen upscale model on Vertex AI from the `upscaleImage` function. It uses the function's own Google account, so there is no key to paste.

1. Turn on billing (the Blaze plan covers it) and enable the **Vertex AI API**: https://console.cloud.google.com/apis/enableflow?apiid=aiplatform.googleapis.com&project=ezmorph-a56a4
2. Give the functions' service account the **Vertex AI User** role. In Google Cloud console, IAM, find `PROJECT_NUMBER-compute@developer.gserviceaccount.com` (the project number is 668785497274) and add the role `Vertex AI User`. (Functions v2 run as that account unless you chose another one.)
3. Check the price per image in the console (Vertex AI, Imagen pricing). It was not in Google's docs when this was built.
4. Settings, set at deploy time or in `functions/.env`:
   - `UPSCALE_MODEL`, default `imagen-4.0-upscale-preview`. It is a **preview** model: if enlarging starts failing with "model not found" in the function logs, Google renamed or retired it. Change this value and redeploy.
   - `VERTEX_LOCATION`, default `us-central1`.
   - `UPSCALE_ENABLED`, default `true`. Set to `false` and redeploy to switch enlarging off without an app update (users see "isn't available right now" and are not charged).
5. After deploying, enlarge a few real blurry photos and look at the results.

## Custom domain

The site lives at **https://ezmorph.app** (registered at Namecheap; email for the domain runs on Zoho, so leave its MX, SPF and DKIM records alone). DNS: `A @ 199.36.158.100`, `A www 199.36.158.100`, plus the `TXT @` verification value the Firebase console shows under Hosting → Add custom domain. Add `www.ezmorph.app` as a second custom domain that redirects to `ezmorph.app`.

## Testing

- Card `4242 4242 4242 4242`, any future date, any CVC. More test cards: https://docs.stripe.com/testing
- Run everything locally against the emulators (needs Java):

  ```bash
  printf 'STRIPE_SECRET_KEY=sk_test_...\nSTRIPE_WEBHOOK_SECRET=whsec_local\n' > functions/.secret.local   # git-ignored
  npm --prefix functions run build
  npx firebase-tools emulators:start
  EXPO_PUBLIC_FIREBASE_EMULATORS=1 npm run web
  ```

  Stripe can't reach your computer, so forward webhooks with the Stripe CLI (`stripe listen --forward-to http://127.0.0.1:5001/ezmorph-a56a4/us-central1/stripeWebhook`) and put the `whsec_` it prints into `.secret.local`.

## Going live

1. Finish Stripe account activation (business details, bank account) so live charges are enabled.
2. In live mode, recreate the three products (same tax code), their three prices with the **same lookup keys**, the Customer Portal settings and the webhook endpoint.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` to the live values and deploy again.
4. Remove the "Test mode" note on the plans screen.
