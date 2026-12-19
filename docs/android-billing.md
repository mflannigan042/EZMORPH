# Android billing (Google Play through RevenueCat)

Android buys Pro through Google Play Billing, run by RevenueCat. The web uses Stripe ([web-payments.md](web-payments.md)). Both end in the same Firestore document, `entitlements/{uid}`, because the AI Cloud Functions read it.

## How it works

| Piece | Where |
| --- | --- |
| App side | `src/lib/billing/index.ts` (RevenueCat SDK), `customerInfo.ts` (RevenueCat to `Entitlement`), `copy.ts` (paywall wording), `errors.ts` |
| Who the buyer is | RevenueCat's app user ID is the Firebase uid (`Purchases.configure({ appUserID })`, `Purchases.logIn(uid)` when the account changes) |
| What unlocks Pro | The RevenueCat entitlement `pro`. The app never looks at product IDs; they only label the plan in Settings |
| Server side | `functions/src/revenuecat.ts` (`revenuecatWebhook`, `syncPlayEntitlement`), pure rules and tests in `revenuecatRules.ts` |
| Restore | Paywall and Settings call `billing.restore()` which is `Purchases.restorePurchases()`. It never charges |
| Cancel | Settings, Manage subscription opens RevenueCat's management link, else `https://play.google.com/store/account/subscriptions?package=com.ezmorph.app` |

The app reads Pro from RevenueCat, so it unlocks the moment Google confirms the payment, even offline. After a purchase, a restore, or an app start with Pro on, it calls `syncPlayEntitlement`, which asks RevenueCat for the customer's current state and writes `entitlements/{uid}`. The `revenuecatWebhook` does the same on every renewal, cancellation, expiry and refund. Neither trusts what the app or the event says: both re-read RevenueCat, so a replayed or late event can't leave a wrong answer.

If a user has both a web (Stripe) and a Play subscription, each store can only switch off Pro that it granted itself (`shouldWriteEntitlement`). A lapsed Play plan does not cancel a live web plan, and the other way round.

A purchase event for an account that was deleted is ignored (the function checks the Firebase user still exists), so a late renewal can't bring `entitlements/{uid}` back.

## Plans

| Plan | Play product | RevenueCat package | Price |
| --- | --- | --- | --- |
| Monthly | subscription `ezmorph_monthly`, base plan `monthly`, with a free-trial offer of 3 days for new subscribers | `$rc_monthly` (Monthly) | $9.99 |
| Yearly | subscription `ezmorph_yearly`, base plan `yearly` | `$rc_annual` (Annual) | $80 |
| Lifetime | one-time in-app product `ezmorph_lifetime` | `$rc_lifetime` (Lifetime) | $150 |

Use these exact product IDs: the plan label in Settings is read from the start of the ID (`ezmorph_monthly`, `ezmorph_yearly`, `ezmorph_lifetime`). A different ID still unlocks Pro, it just shows no plan name.

## Owner steps (nothing here can be done from code)

1. **Google Play Console.** Create the app `com.ezmorph.app`, upload a first build to a testing track, then create the three products above (Monetize, Subscriptions and In-app products). Add the 3-day free-trial offer on the Monthly base plan, for new subscribers only. Add your own Google account as a license tester.
2. **RevenueCat.** Create a project, add the Android app (package `com.ezmorph.app`) and upload the Google Play service-account JSON (RevenueCat's guide: Project settings, Apps, Google Play). Import the three products, create the entitlement `pro` and attach all three products to it, create an offering named `default` marked Current with the three packages above.
3. **Keys.**
   - RevenueCat, API keys: copy the **Android public SDK key** (`goog_…`). Set it as the build variable `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (an EAS environment variable, see `docs/ENV.template.md`). It is public by design.
   - RevenueCat, API keys: create a **secret API key** (v1) and save it as a Cloud Function secret: `firebase functions:secrets:set REVENUECAT_API_KEY`.
   - Choose a long random string and save it as `firebase functions:secrets:set REVENUECAT_WEBHOOK_AUTH`.
4. **Deploy** the functions: `firebase deploy --only functions` (new: `revenuecatWebhook`, `syncPlayEntitlement`). Firestore rules did not change in behaviour.
5. **Webhook.** RevenueCat, Project settings, Integrations, Webhooks: URL `https://us-central1-ezmorph-a56a4.cloudfunctions.net/revenuecatWebhook`, and **Authorization header value** = the exact string from `REVENUECAT_WEBHOOK_AUTH`. Send a test event: the function answers 200.
6. **Build.** The app has a new native module, so make a new development build: `eas build --profile development --platform android`. Without the key, a development build falls back to a preview unlock that never charges; a release build with no key sells nothing and says so.

## Testing

- Install the build from the Play testing track on a phone signed in with a license-tester account. Test purchases are free, and Play renews a monthly test plan every 5 minutes.
- Check each plan: buy, see Pro unlock, open Settings (plan name, renewal date, Manage subscription), then `entitlements/{uid}` in the Firestore console shows `source: "play_store"`.
- Cancel in Play: the Settings line becomes "Canceled. Pro stays on until …", and after expiry the app returns to the paywall and `pro` is `false`.
- Reinstall, sign in, tap Restore purchases: Pro comes back with no charge.
- Free trial: the paywall shows the first-charge date three days out.
- Refund a Lifetime or subscription purchase in Play Console: the webhook should switch Pro off.

## Not done / known gaps

- Nothing here has run against Google Play or RevenueCat yet. The code is type-checked and the pure rules are unit-tested (`functions/src/revenuecatRules.test.ts`, `src/lib/billing/customerInfo.test.ts`, `copy.test.ts`); the SDK calls were not run on a device.
- The prices on the paywall are fixed US prices, not the store's localized ones (the launch market is US only).
- Deleting an account now also deletes the person's RevenueCat customer (`deleteRevenueCatCustomer` in `functions/src/revenuecat.ts`, called by `deleteAccount`; REST `DELETE /v1/subscribers/{uid}`, which RevenueCat queues; a 404 counts as done). It does **not** cancel a Play subscription (the app tells people to cancel in Play). If RevenueCat refuses or is down, the deletion stops with a try-again message before anything of ours is removed. `deleteAccount` now uses the `REVENUECAT_API_KEY` secret, so that secret must be set before deploying it. Not run against RevenueCat yet. Known narrow race: a RevenueCat event for that person arriving in the moments between the RevenueCat delete and the Firebase user delete could re-create an empty customer, because RevenueCat's read call creates customers that don't exist.
- A trial can only be granted once per Google account by Play itself. The paywall says the trial is for first-time subscribers.
- iPhone (release 2) uses the same code with `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and App Store products; none of that is set up.
