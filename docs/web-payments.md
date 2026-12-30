# Web payments (Stripe)

The web app sells the two paid plans (Pro and Max, monthly or yearly, no free trial) through Stripe Checkout with **Managed Payments** turned on. Stripe is the merchant of record, so it calculates and pays sales tax, screens fraud, handles disputes and sends receipts. iPhone and Android purchases will go through Apple and Google with RevenueCat instead (store rules).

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
| Plan the app reads (`pro` = has any paid plan, `plan` = pro / max, `period` = monthly / yearly) | Firestore `entitlements/{uid}` (users can read only their own; only functions write) |
| Stripe customer link | Firestore `billing/{uid}` (server only) |
| Security rules | `firestore.rules` |
| App side | `src/lib/billing/` (`index.web.ts` is Stripe; `index.ts` is RevenueCat for phones, see [android-billing.md](android-billing.md)) |

Plans are found by price **lookup key**, so test and live mode need no code changes:

| Plan | Lookup key | Price |
| --- | --- | --- |
| Plan | Lookup key | Price | AI edits a month | At once |
| --- | --- | --- | --- | --- |
| Pro, monthly | `ezmorph_pro_monthly` | $12.99 / month | 75 | 2 |
| Pro, yearly | `ezmorph_pro_yearly` | $79.99 / year | 75 | 2 |
| Max, monthly | `ezmorph_max_monthly` | $29.99 / month | 200 | 8 |
| Max, yearly | `ezmorph_max_yearly` | $199.99 / year | 200 | 8 |

`createCheckoutSession` compares the Stripe price with the numbers in `functions/src/plans.ts` and refuses to open Checkout when the amount, currency or interval differs ("That plan is not available right now", with the reason in the function log). So nobody can agree to one price and be charged another.

Free ($0) has no Stripe price: signed-in people with no subscription have no `entitlements/{uid}` access and no AI tools. There is no trial or lifetime price. "At once" is a guard against misuse and isn't advertised. The limits are enforced by `aiEdit` and `upscaleImage` (`functions/src/plans.ts`, `aiRules.ts`).

Prices are tax-exclusive; Managed Payments adds sales tax at checkout. Someone who already has a paid plan can't start a second subscription in Checkout (the function refuses); they change plan in the Customer Portal.

### Moving to the prices of 30 December 2026 (not done yet, in test or live mode)

Stripe still has the earlier prices (Pro $39.99, Ultimate $59, Max $259). A price's amount can't be edited, so new ones are needed. In the Stripe dashboard, test mode first, then live:

1. On the Pro product, add two recurring USD prices, **tax-exclusive**: $12.99 every month and $79.99 every year. On the Max product: $29.99 every month and $199.99 every year.
2. Give them the lookup keys in the table above. `ezmorph_pro_monthly` and `ezmorph_max_monthly` are on the old prices now, so choose to transfer the key when Stripe asks.
3. Archive the old prices and the Ultimate product.
4. Customer Portal settings: under "Customers can switch plans", list exactly the four new prices.
5. Deploy the functions, then the web app straight after. Between steps 2 and 5 the old functions would sell the new prices behind the old plans screen, so do them together, while Checkout is still in test mode.

An old test subscription (Ultimate, or a price whose lookup key was transferred) still counts as a paid plan, with the Pro limits (`plan` is empty).

## One-time setup (test mode)

Done on 19 December 2026, before the new prices above. Already done in the Stripe sandbox ("EZMORPH app sandbox", test mode): three products (EZMorph Pro, EZMorph Ultimate, EZMorph Max, tax code `txcd_10103100`) with one monthly tax-exclusive USD price each, lookup keys `ezmorph_pro_monthly` $39.99, `ezmorph_ultimate_monthly` $59 and `ezmorph_max_monthly` $259; the default Customer Portal configuration with plan switching on for those three prices (prices only, no quantity changes; upgrades are charged straight away, downgrades wait for the period end; cancelling stays at period end); and a webhook endpoint pointing at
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
