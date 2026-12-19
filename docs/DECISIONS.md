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
| Four plans from 19 December 2026: Free $0, Pro $39.99, Ultimate $59, Max $259, all monthly; no trial, yearly or lifetime | Owner decision, modelled on the shape of Instasize's tiers. Replaces the paywall-first model (Monthly $9.99 / Yearly $80 / Lifetime $150). Names, prices and limits are in `src/constants/plans.ts` and `functions/src/plans.ts` |
| Free needs a sign-in but no purchase; the AI tools are the paid line | Keeps accounts for sync and abuse control. AI edits cost real money per call, so they can't be free |
| Entitlement field `pro` now means "has any paid plan"; `plan` says which | Renaming it would break deployed rules, functions and saved documents. `plan` is `pro`, `ultimate` or `max`; an old or missing plan name is treated as Pro |
| One RevenueCat entitlement per plan, the plan is the highest active one | Keeps "check the entitlement, never product IDs"; Max's product is attached to all three entitlements |
| "Concurrent generations" is implemented as AI edits running at once (2 / 4 / 8), plus a bigger monthly allowance (60 / 150 / 500) | The only AI work that exists is edits, so the limit applies to them. The monthly numbers are the owner-approved defaults; change them in the two `plans.ts` files. Not built, so not advertised: AI video models, AI chat editing |
| Plans screen stays at `/paywall` | Stripe Checkout's return URL is `${origin}/paywall` |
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
| Library sizes (19 December) are public platform facts written from memory and are all unchecked; the picker shows "Not yet compared with <host>" | Better to say so than to publish a guess as official. Sizes under 64 px (320×50 banners, 32 px favicons) are left out because custom sizes start at 64 |
| Filters are generated from a recipe table into 4×5 colour matrices; the first 15 ids never change | Saved projects store the look id. Vignette, sharpen, clarity and grain are drawn by the canvas, not the matrix, so a look stays a pure colour change |
| Background removal asks Gemini for a flat green background and removes the green on the device | The Gemini image API returns no transparency. Costs one AI edit, needs no new service, and the same code runs on web and phones. Limit: a strongly green subject is partly removed |
| Batch is one size/format/look for every photo, processed one at a time on the device; web gives a ZIP, phones save each photo as it is made | Memory stays at one photo; nothing is uploaded, so the Privacy Policy is unchanged |
| Collage layouts are unit rectangles that tile the canvas exactly; the same `CollageScene` draws the preview and the export | Preview and file can't disagree, and the layouts can be tested without Skia |
| Video resizing: Mediabunny (WebCodecs) in the browser, and a local Android Expo module on Media3 Transformer | Everything stays on the device, so the Privacy Policy and Play data safety answers are unchanged (the phone uses the system photo picker and writes to Movies/EZMorph through MediaStore, so no new permission). Mediabunny is MPL-2.0 and used unmodified. Web: MP4 only where the browser has an H.264 encoder, else WebM; input capped at 500 MB because the result is built in memory. Android: MP4 (H.264, AAC) only, since Transformer writes MP4; the module is app code in `modules/ezmorph-video` (not a library such as FFmpeg-Kit, which is retired); input capped at 1 GB; a bitrate is passed in instead of a quality level, from `qualityBitrate`. A long job can be stopped if Android kills the app in the background (no foreground service yet). iPhone is release 2 |
| AI upload notice is a hint under the AI button, not a sheet (19 December 2026) | The owner accepted the hint, which says the photo is sent to Google's Gemini for that edit only, is not stored by us and is kept briefly by Google. The PRD no longer asks for a sheet |
| A size's `maxKB` is set only where an official page states a limit; `formatNote` says which file types a platform's page lists | The Amazon 10,240 KB limit was in the data but on no Amazon page, so it was removed. "Not listed" is not "refused": the note says what the page names |
| Etsy shop banner is 1600 × 400 and mini banner 1600 × 213 (were 3360 × 840 and 1200 × 300) | Etsy's image page gives 1600 × 400 (big banner) and 1600 × 213 (mini banner) as recommended; ids did not change |
