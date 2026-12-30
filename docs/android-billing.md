# Android billing (Google Play through RevenueCat)

Android buys Pro and Max (monthly or yearly, no free trial) through Google Play Billing, run by RevenueCat. The web uses Stripe ([web-payments.md](web-payments.md)). Both end in the same Firestore document, `entitlements/{uid}`, because the AI Cloud Functions read it.

## How it works

| Piece | Where |
| --- | --- |
| App side | `src/lib/billing/index.ts` (RevenueCat SDK), `customerInfo.ts` (RevenueCat to `Entitlement`), `copy.ts` (plans-screen wording), `errors.ts` |
| Who the buyer is | RevenueCat's app user ID is the Firebase uid (`Purchases.configure({ appUserID })`, `Purchases.logIn(uid)` when the account changes) |
| What unlocks a plan | Two RevenueCat entitlements: `pro` and `max`. The plan is the highest active one (the Max products are attached to both, Pro's to `pro`). Access never depends on a product ID; the word "yearly" in it only decides whether the app shows the monthly or the yearly price |
| Server side | `functions/src/revenuecat.ts` (`revenuecatWebhook`, `syncPlayEntitlement`), pure rules and tests in `revenuecatRules.ts` |
| Restore | The plans screen and Settings call `billing.restore()` which is `Purchases.restorePurchases()`. It never charges |
| Cancel | Settings, Manage subscription opens RevenueCat's management link, else `https://play.google.com/store/account/subscriptions?package=com.ezmorph.app` |

The app reads the plan from RevenueCat (and a plan bought on the website from `entitlements/{uid}`), so a Play purchase unlocks the moment Google confirms the payment, even offline. After a purchase, a restore, or an app start with Pro on, it calls `syncPlayEntitlement`, which asks RevenueCat for the customer's current state and writes `entitlements/{uid}`. The `revenuecatWebhook` does the same on every renewal, cancellation, expiry and refund. Neither trusts what the app or the event says: both re-read RevenueCat, so a replayed or late event can't leave a wrong answer.

If a user has both a web (Stripe) and a Play subscription, each store can only switch off a plan that it granted itself (`shouldWriteEntitlement`). A lapsed Play plan does not cancel a live web plan, and the other way round.

A purchase event for an account that was deleted is ignored (the function checks the Firebase user still exists), so a late renewal can't bring `entitlements/{uid}` back.

## Plans

| Plan | Play product | RevenueCat entitlements it unlocks | RevenueCat package id | Price |
| --- | --- | --- | --- | --- |
| Pro, monthly | subscription `ezmorph_pro_monthly`, one monthly base plan | `pro` | `pro` | $12.99 |
| Pro, yearly | subscription `ezmorph_pro_yearly`, one yearly base plan | `pro` | `pro_yearly` | $79.99 |
| Max, monthly | subscription `ezmorph_max_monthly`, one monthly base plan | `max`, `pro` | `max` | $29.99 |
| Max, yearly | subscription `ezmorph_max_yearly`, one yearly base plan | `max`, `pro` | `max_yearly` | $199.99 |

No free-trial offer and no lifetime product. The package ids are **custom identifiers**, not the `$rc_monthly` kind: the app finds each package by that exact id in the current offering (`packageFor` in `src/lib/billing/index.ts`). Keep "yearly" in the yearly product ids.

## Owner steps (nothing here can be done from code)

1. **Google Play Console.** Create the app `com.ezmorph.app`, upload a first build to a testing track, then create the four subscriptions above (Monetize, Subscriptions), each with its one base plan and **no** offers. Add your own Google account as a license tester. If you made any earlier products (Ultimate, or Pro and Max at their old prices), deactivate Ultimate and change the prices of the other two.
2. **RevenueCat.** Create a project, add the Android app (package `com.ezmorph.app`) and upload the Google Play service-account JSON (RevenueCat's guide: Project settings, Apps, Google Play). Import the four products, create the entitlements `pro` and `max`, attach products to them as the table says (both Max products to `max` and `pro`, both Pro products to `pro`), and create an offering named `default` marked Current with four custom packages whose identifiers are exactly `pro`, `pro_yearly`, `max` and `max_yearly`.
3. **Keys.**
   - RevenueCat, API keys: copy the **Android public SDK key** (`goog_…`). Set it as the build variable `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (an EAS environment variable, see `docs/ENV.template.md`). It is public by design.
   - RevenueCat, API keys: create a **secret API key** (v1) and save it as a Cloud Function secret: `firebase functions:secrets:set REVENUECAT_API_KEY`.
   - Choose a long random string and save it as `firebase functions:secrets:set REVENUECAT_WEBHOOK_AUTH`.
4. **Deploy** the functions: `firebase deploy --only functions` (new: `revenuecatWebhook`, `syncPlayEntitlement`). Firestore rules did not change in behaviour.
5. **Webhook.** RevenueCat, Project settings, Integrations, Webhooks: URL `https://us-central1-ezmorph-a56a4.cloudfunctions.net/revenuecatWebhook`, and **Authorization header value** = the exact string from `REVENUECAT_WEBHOOK_AUTH`. Send a test event: the function answers 200.
6. **Build.** The app has a new native module, so make a new development build: `eas build --profile development --platform android`. Without the key, a development build falls back to a preview unlock that never charges; a release build with no key sells nothing and says so.

## Testing

- Install the build from the Play testing track on a phone signed in with a license-tester account. Test purchases are free, and Play renews a monthly test plan every 5 minutes.
- Check each plan: buy, see the plan unlock, open Settings (plan name, renewal date, Manage subscription), then `entitlements/{uid}` in the Firestore console shows `source: "play_store"`.
- Cancel in Play: the Settings line becomes "Canceled. Pro stays on until …" (with the plan's own name), and after expiry the account is on Free and `pro` is `false`.
- Reinstall, sign in, tap Restore purchases: your plan comes back with no charge.
- The plans screen shows today's date as the charge date and the date one month (or one year) out as the renewal. There is no trial.
- Refund a subscription purchase in Play Console: the webhook should move the account back to Free.
- Change plan: buy Pro, then on the plans screen switch to Max (Play shows the prorated price; the plan is Max straight away and `entitlements/{uid}` says `plan: "max"`), then back down to Pro (a message says Max stays until the renewal; after Play's 5-minute test renewal the plan becomes Pro). Do the same with the yearly plans.
- Buy Max, then check `entitlements/{uid}` says `plan: "max"` and that Max allows 8 AI edits at once (the function refuses the 9th with a "Your plan runs 8 AI edits at a time" message).

## Not done / known gaps

- Nothing here has run against Google Play or RevenueCat yet. The code is type-checked and the pure rules are unit-tested (`functions/src/revenuecatRules.test.ts`, `src/lib/billing/customerInfo.test.ts`, `copy.test.ts`); the SDK calls were not run on a device.
- The prices on the plans screen are fixed US prices, not the store's localized ones (the launch market is US only).
- Deleting an account now also deletes the person's RevenueCat customer (`deleteRevenueCatCustomer` in `functions/src/revenuecat.ts`, called by `deleteAccount`; REST `DELETE /v1/subscribers/{uid}`, which RevenueCat queues; a 404 counts as done). It does **not** cancel a Play subscription (the app tells people to cancel in Play). If RevenueCat refuses or is down, the deletion stops with a try-again message before anything of ours is removed. `deleteAccount` now uses the `REVENUECAT_API_KEY` secret, so that secret must be set before deploying it. Not run against RevenueCat yet. Known narrow race: a RevenueCat event for that person arriving in the moments between the RevenueCat delete and the Firebase user delete could re-create an empty customer, because RevenueCat's read call creates customers that don't exist.
- **Changing plan on Android** is built (`changePlan` in `src/lib/billing/index.ts`, buttons on the plans screen for someone with a renewing Play plan) but **has not been run against Google Play**. Someone who already has a paid plan never sees the buy buttons, so a second subscription can't be started by mistake. Instead the plans screen lists the other plan, billed the same way (monthly or yearly), with a Switch button. Moving between monthly and yearly isn't offered in the app: the person cancels and chooses again when the plan ends. It is one Play replacement purchase (`purchasePackage` with `oldProductIdentifier` = the held subscription id, without the base plan, and a replacement mode): an **upgrade** uses `CHARGE_PRORATED_PRICE` (the difference is charged now, the renewal date stays, the new plan is on at once) and a **downgrade** uses `DEFERRED` (the person keeps the higher plan until the paid month or year ends, then the lower one starts and is charged). After a downgrade the app shows a message but nothing remembers the pending change, so the plans screen still shows the old plan until the renewal. Only a renewing Play plan can be changed in the app: a canceled one (it ends, it doesn't renew) or a promotional grant has no subscription to replace, and those people use Manage subscription. Google decides if a replacement mode is allowed for the pair of subscriptions, so test both directions, monthly and yearly.
- iPhone (release 2) uses the same code with `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and App Store products; none of that is set up.
