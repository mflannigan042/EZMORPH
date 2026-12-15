# Decisions

Add a row when a choice is made that someone might later undo by mistake.

| Decision | Why |
| --- | --- |
| One Expo codebase for web, Android and iPhone | One editor to build and fix |
| Skia canvas for preview and export | The saved file matches what was on screen |
| Stripe Managed Payments on web | Stripe is merchant of record and handles sales tax, fraud and disputes |
| Store billing through RevenueCat on phones | Apple and Google require in-app purchase |
| Web and Google Play first, iPhone second | Release 1 must not depend on an Apple Developer account |
| Prices found by lookup key | Test and live Stripe need no code change |
| Entitlement rebuilt from Stripe's current state | Safe against replayed and out-of-order webhooks |
| AI calls go through a Cloud Function | The key stays secret and allowances can't be edited by the app |
| Firebase Android BoM pinned to 34.19.0 | BoM 35 doesn't compile with the Kotlin version Expo SDK 58 uses |
| `web.output` is `single` | Static rendering would run Skia without CanvasKit |
| Dark theme only | One brand look on every platform |
