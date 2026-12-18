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
| Preset sizes carry a `source` link and are not `checked` until someone has read an official help page for that size and written the date | A wrong platform size would be published as fact; blog posts and "fb-answers" pages don't count |
| A custom size is stored in pixels; inches and cm are only for typing and reading | An export is always whole pixels, so 1234 × 567 can't drift through unit rounding |
| Copy to clipboard always writes a PNG, whatever format is chosen | Browsers accept only PNG on the clipboard; Export keeps the chosen format and size limit |
| Photo pan is stored as -1 to 1 of the photo's overflow, not in pixels | It stays in range when the zoom, border or output size changes, and the preview matches the export |
| Border styles are plain SVG path data scaled by the border width | The preview and the full-size export draw the same picture, and the shapes can be unit tested without Skia |
| "Under N KB" export lowers quality only (92 down to 40) and never shrinks the picture | The output keeps the exact pixel size the user chose; if it can't fit, the app says so |
| Stretch distorts the photo on purpose and says so | The PRD asks for it; Fill and No crop stay the safe defaults |
| A transparent background becomes white in a JPG export, and the app says so | JPG can't hold alpha (a test showed clear pixels come back opaque and dark); PNG and WebP keep it |
| Check file size runs the real quality search and saves nothing | The estimate can't disagree with the export |
