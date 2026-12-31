# Web payments (Stripe)

The web app sells the two paid plans (Pro and Max, monthly or yearly, no free trial) through Stripe Checkout with **Managed Payments** turned on. Stripe is the merchant of record, so it calculates and pays sales tax, screens fraud, handles disputes and sends receipts. iPhone and Android purchases will go through Apple and Google with RevenueCat instead (store rules).

## How it works

```
Plans screen (web) ──createCheckoutSession──▶ Cloud Function ──▶ Stripe Checkout page
                                                              │ customer pays
Stripe ──webhook──▶ stripeWebhook (Cloud Function) ──▶ Firestore entitlements/{uid}
                                                              │ live listener
App unlocks the plan ◀─────────────────────────────────────────────┘
Settings ▶ Cancel plan, or Change plan or card ──createPortalSession──▶ Stripe Customer Portal
```

| Piece | Where |
| --- | --- |
| Cloud Functions (`createCheckoutSession`, `createPortalSession`, `stripeWebhook`) | `functions/src/` |
| Plan the app reads (`pro` = has any paid plan, `plan` = pro / max, `period` = monthly / yearly) | Firestore `entitlements/{uid}` (users can read only their own; only functions write) |
| Stripe customer link | Firestore `billing/{uid}` (server only) |
| Security rules | `firestore.rules` |
| App side | `src/lib/billing/` (`index.web.ts` is Stripe; `index.ts` is RevenueCat for phones, see [android-billing.md](android-billing.md)) |

The renewal box, plan emails and the US-only check: [plan-emails.md](plan-emails.md).

Plans are found by price **lookup key**, so test and live mode need no code changes:

| Plan | Lookup key | Price | AI edits a month | At once |
| --- | --- | --- | --- | --- |
| Pro, monthly | `ezmorph_pro_monthly` | $12.99 / month | 75 | 2 |
| Pro, yearly | `ezmorph_pro_yearly` | $79.99 / year | 75 | 2 |
| Max, monthly | `ezmorph_max_monthly` | $29.99 / month | 200 | 8 |
| Max, yearly | `ezmorph_max_yearly` | $199.99 / year | 200 | 8 |

`createCheckoutSession` compares the Stripe price with the numbers in `functions/src/plans.ts` and refuses to open Checkout when the amount, currency or interval differs ("That plan is not available right now", with the reason in the function log). So nobody can agree to one price and be charged another.

Free ($0) has no Stripe price: signed-in people with no subscription have no `entitlements/{uid}` access and no AI tools. There is no trial or lifetime price. "At once" is a guard against misuse and isn't advertised. The limits are enforced by `aiEdit` and `upscaleImage` (`functions/src/plans.ts`, `aiRules.ts`).

Prices are tax-exclusive; Managed Payments adds sales tax at checkout. Someone who already has a paid plan can't start a second subscription in Checkout (the function refuses); they change plan in the Customer Portal.

### Moving to the prices of 30 December 2026 (test mode: steps 1 to 5 done 31 December 2026)

Done in the sandbox: the four prices are active under the lookup keys above, the monthly ones are the defaults, the plan-switching list holds only those four, and the $39.99 and $259 prices and EZMorph Ultimate are archived. The product descriptions now say 75 and 200 AI edits a month. One test subscription on the $39.99 price is still active. Repeat these steps in live mode. The earlier prices were Pro $39.99, Ultimate $59 and Max $259; a price's amount can't be edited, so new ones were needed. All of this happens in the Stripe sandbox "EZMORPH app sandbox"; live mode comes later ("Going live").

1. Product catalog. There are two products called EZMorph Pro. Use the one whose price is $39.99 with the lookup key `ezmorph_pro_monthly`; the older one (Monthly, Yearly, Lifetime) isn't used by the code.
2. Free the two keys that are still taken: edit the $39.99 price and change its lookup key to `ezmorph_pro_monthly_old`, and the $259 price on EZMorph Max to `ezmorph_max_monthly_old`.
3. Add the four prices in the table above: flat rate, recurring, USD, tax **not** included in the price (exclusive), with exactly those lookup keys. Make the new monthly price each product's default price.
4. Customer Portal settings, "Switch plan": take out the old prices and list exactly the four new ones. Quantities stay off, proration is invoiced immediately, and downgrades (a lower amount or a shorter period) wait for the end of the billing period. The portal can't offer two prices of one product with the same period, so the old ones must go.
5. Archive the $39.99 and $259 prices and the EZMorph Ultimate product.
6. Merge, then release the server and the website together (next section). Between steps 2 and 6 test checkout doesn't work or sells the new price behind the old plans screen, which is harmless in test mode only.

An old test subscription (Ultimate, or a price whose lookup key was changed) still counts as a paid plan, with the Pro limits (`plan` is empty). Cancel it before testing: an account with a plan can't open Checkout.

### Releasing the new plans together with App Check

They are safe in one release: App Check only touches `aiEdit` and `upscaleImage`, and with `APP_CHECK=log` it refuses nobody. Keep `log` in this release and change to `enforce` on its own later ([app-check.md](app-check.md)).

1. Run the *Web release build* workflow on `main` and download `ezmorph-web`, so the site is ready before the server changes.
2. Cloud Shell, in the `EZMORPH` folder: `git pull`, check that `functions/.env.ezmorph-a56a4` is there (it holds `AI_TEST_USERS`; without it test accounts lose AI), then
   `npm --prefix functions ci && npx firebase-tools deploy --only functions --project ezmorph-a56a4`
3. Straight after, put the downloaded site in `dist/` and run `npx firebase-tools deploy --only hosting --project ezmorph-a56a4`.

**Server first, never the website first.** The old server ignores the yearly choice and would sell a monthly plan to someone who pressed Yearly. The new server handles pages from the old website: Pro and Max sell monthly, and Ultimate is refused.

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
   npx firebase-tools functions:secrets:set RESEND_API_KEY --project ezmorph-a56a4
   cat > functions/.env <<'E'
   WEB_ORIGINS=http://localhost:8081,https://ezmorph.app,https://www.ezmorph.app,https://ezmorph-a56a4.web.app,https://ezmorph-a56a4.firebaseapp.com
   AI_MODEL=gemini-nano-banana-3
   UPSCALE_MODEL=imagen-4.0-upscale-preview
   VERTEX_LOCATION=us-central1
   UPSCALE_ENABLED=true
   APP_CHECK=log
   STRIPE_TERMS_BOX=off
   E
   npx firebase-tools deploy --only functions,firestore --project ezmorph-a56a4
   ```

   Lessons from the first deploy (19 December 2026):
   - Run every command from inside the `EZMORPH` folder. From the home folder the CLI says "No currently active project", and `firebase init` is the wrong command.
   - `login --no-localhost` says "Already logged in" in Cloud Shell and shows no link; that is fine.
   - **All five secrets must exist (`RESEND_API_KEY` can be `none`) before the deploy**, or it stops on a prompt. The two RevenueCat ones are needed because `revenuecatWebhook`, `syncPlayEntitlement` and `deleteAccount` read them. Do not use a placeholder for `REVENUECAT_API_KEY`: `deleteAccount` would call RevenueCat with it and every account deletion would fail. Only an empty value is skipped.
   - **Put the non-secret settings in `functions/.env` (the block above) before deploying.** Without them the CLI asks for each one (`WEB_ORIGINS`, `AI_MODEL`, and so on), and in Cloud Shell those prompts ended in "An unexpected error has occurred". The file stays in Cloud Shell and holds no secrets; there is nothing to commit.
   - The first deploy enables several APIs by itself ("missing required API… Enabling now") and sets a container-image cleanup policy; answer `1` day when asked.
   - On a first deploy one function can fail with HTTP 409 "Could not create bucket gcf-v2-sources-…" (several functions create the same build bucket at once). On 19 December `upscaleImage` was the one; deploying it alone (`--only functions:upscaleImage`) worked.

   - `STRIPE_SECRET_KEY`: paste the **test** secret key (Stripe Dashboard → Developers → API keys, starts with `sk_test_`).
   - `STRIPE_WEBHOOK_SECRET`: Stripe Dashboard → Developers → Webhooks → the EZMorph endpoint → **Reveal** signing secret (starts with `whsec_`). After changing it, deploy `functions:stripeWebhook`.
   - AI edits need no key. `aiEdit` calls Gemini on Google Cloud (`aiplatform.googleapis.com`, location `global`) as the function's own service account, billed to the Firebase project. Do steps 1 and 2 of "Enlarge photos (Vertex AI)" below once; they cover both. The image model is `AI_MODEL` (default `gemini-nano-banana-3`).
   - Each prompt hides what you paste. Keys never go in the repo or in chat.
4. **Authorized domains.** Firebase console → Authentication → Settings → Authorized domains: the web app's domains must be listed. Add `ezmorph.app` and `www.ezmorph.app` (the defaults already cover `localhost`, `ezmorph-a56a4.web.app` and `ezmorph-a56a4.firebaseapp.com`).

Checkout only sends people back to these web addresses: `https://ezmorph.app`, `https://www.ezmorph.app`, `https://ezmorph-a56a4.web.app`, `https://ezmorph-a56a4.firebaseapp.com` and `http://localhost:8081`. To add another, change `WEB_ORIGINS` (set it in `functions/.env` and redeploy).

## Keeping AI costs under control

- **Test purchases get no AI.** While Stripe is in test mode anyone can "buy" a plan with the public test card. Only the accounts in `AI_TEST_USERS` can then use AI. It is a comma-separated list of Firebase user IDs (Firebase console, Authentication, Users, "User UID"), not emails: an email on a password account may not belong to the person. Keep it out of git (this repository is public) in `functions/.env.ezmorph-a56a4`, which is git-ignored and overrides `functions/.env`.
- **A daily total for everybody.** `AI_DAILY_LIMIT` in `functions/.env` (500). AI edits and Enlarge share it, and test accounts count too. When it is reached, everybody's AI stops until midnight UTC and customers read "AI tools are resting for today. Please try again tomorrow. You weren't charged an edit." Raise it as customers arrive. `0` turns AI off. A value in `functions/.env.ezmorph-a56a4` wins over this one.
- **A warning at 70%.** The edit that brings the day to 70% of the limit writes `AI daily limit is 70% used` to the log. To get it by email, in Google Cloud open Logs Explorer, run the query `jsonPayload.message="AI daily limit is 70% used" OR jsonPayload.message="AI stopped: the daily limit for all accounts is used up"`, then Actions, Create log alert, and choose your email as the notification channel.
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

## Paid, but stuck on "Confirming your purchase…"

Stripe took the payment but its message didn't turn the plan on. Don't pay again: the app can't refuse a second purchase until the plan is on.

1. Read the function's log in Cloud Shell:

   ```bash
   gcloud logging read 'resource.labels.service_name="stripewebhook"' --project ezmorph-a56a4 --freshness=1h --limit 20 --format='value(timestamp,severity,httpRequest.status,jsonPayload.message,jsonPayload.err)'
   ```

2. "Rejected webhook with a bad signature" means `STRIPE_WEBHOOK_SECRET` isn't this endpoint's signing secret. Set it again (above) and run `npx firebase-tools deploy --only functions:stripeWebhook --project ezmorph-a56a4`.
3. "Webhook handling failed" is an error in our code; the text next to it says which.
4. In Stripe, open the endpoint, **Event deliveries**, pick the failed event and press **Resend**. Then reload the app.

## Going live

The owner does all of this. Do it in order: while real payments are on, the site must not say "Test mode" (it follows the server's Stripe key).

**Get ready (nothing changes for customers)**

0. Finish "Real sales stay off until this is done" in [plan-emails.md](plan-emails.md). The server refuses live sales before that.
1. In Stripe, leave the sandbox and finish activating the account (business details, bank account).
2. In live mode, turn on [Managed Payments](https://dashboard.stripe.com/settings/managed-payments). Stripe reviews whether the account may use it. Checkout won't open without it, so wait for the yes.
3. Create two products in live mode, tax code `txcd_10103100`: EZMorph Pro ("AI editing tools: 75 AI edits a month.") and EZMorph Max ("AI editing tools: 200 AI edits a month."). Give them the four prices and lookup keys from the table at the top: recurring, USD, tax not included, monthly as the default. The server finds prices by lookup key and refuses one with a different amount.
4. Set up the [Customer Portal](https://dashboard.stripe.com/settings/billing/portal) in live mode: payment method, invoices, and email and address on; cancel at the end of the period; Switch plan on with exactly the four prices, quantities off, proration invoiced immediately, downgrades (lower amount or shorter period) at the end of the period.
5. Create a [webhook endpoint](https://dashboard.stripe.com/webhooks) in live mode with the address `https://us-central1-ezmorph-a56a4.cloudfunctions.net/stripeWebhook` and the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, and `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`.
6. The server must already run the version that keeps test and live customers apart (`functions/src/stripeMode.ts`). Without it, accounts that tested can't buy, manage or delete.

**Switch**

7. In the **sandbox**, cancel every active subscription immediately, while the server still listens to it. That takes the test plans off those accounts. A test plan left on would stay on, and its account couldn't buy.
8. Check that the published website is a build that asks the server for the "Test mode" note (`checkoutMode`). The note then goes away by itself after step 9, so no special build is needed.
9. Straight after, in Cloud Shell, put in the live secret key (`sk_live_`) and the live endpoint's own signing secret (`whsec_`). Paste them only at the hidden prompts. If it offers to redeploy, answer no; the last line does it.

   ```bash
   npx firebase-tools functions:secrets:set STRIPE_SECRET_KEY --project ezmorph-a56a4
   npx firebase-tools functions:secrets:set STRIPE_WEBHOOK_SECRET --project ezmorph-a56a4
   npx firebase-tools deploy --only functions --project ezmorph-a56a4
   ```

**Check**

10. Make one real purchase with an account that isn't in `AI_TEST_USERS`. Check that the plan turns on, one AI edit and one Enlarge work, Cancel plan and Change plan or card open, and Stripe's live endpoint shows every delivery as 200. It costs real money; refund it in Stripe and cancel the subscription.
11. Disable the sandbox's webhook endpoint. Its messages are now refused, because the signing secret changed.

To go back, set both secrets to the test values and deploy the functions again. Live customers keep their own IDs, but their changes in Stripe don't reach the app until the live values are back.
