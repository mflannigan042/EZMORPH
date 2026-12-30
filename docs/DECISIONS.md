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
| Three plans from 30 December 2026: Free $0, Pro $12.99 a month or $79.99 a year, Max $29.99 a month or $199.99 a year; no trial, no lifetime | Owner decision. Replaces the four plans of 19 December (Pro $39.99, Ultimate $59, Max $259, monthly only). Names, prices and limits are in `src/constants/plans.ts` and `functions/src/plans.ts` |
| Free keeps 10 of 22 filters, every line border, 8 of 33 themed borders and batches of 10; no export limit and no watermark | Owner decision, 30 December 2026. Locked items explain themselves when pressed, never at export, and a project that already uses one still opens and saves |
| Free needs a sign-in but no purchase; the AI tools are the paid line | Keeps accounts for sync and abuse control. AI edits cost real money per call, so they can't be free |
| Entitlement field `pro` now means "has any paid plan"; `plan` says which | Renaming it would break deployed rules, functions and saved documents. `plan` is `pro` or `max`; an old or missing plan name is treated as Pro |
| One RevenueCat entitlement per plan, the plan is the highest active one | Keeps "check the entitlement, never product IDs"; Max's product is attached to all three entitlements |
| "Concurrent generations" is implemented as AI edits running at once (2 / 8 since 30 December 2026), plus a bigger monthly allowance (75 / 200) | The only AI work that exists is edits, so the limit applies to them. The monthly numbers are the owner-approved defaults; change them in the two `plans.ts` files. Not built, so not advertised: AI video models, AI chat editing |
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
| 22 filters drawn by shaders, plus the old 4×5 color matrices kept only for saved projects | A color matrix can only shift colors, so 97 of them looked alike (owner, 28 December). Old ids never change because saved projects store them |
| Background removal asks Gemini for a flat green background and removes the green on the device | The Gemini image API returns no transparency. Costs one AI edit, needs no new service, and the same code runs on web and phones. Limit: a strongly green subject is partly removed |
| Batch is one size/format/look for every photo, processed one at a time on the device; web gives a ZIP, phones save each photo as it is made | Memory stays at one photo; nothing is uploaded, so the Privacy Policy is unchanged |
| Collage layouts are unit rectangles that tile the canvas exactly; the same `CollageScene` draws the preview and the export | Preview and file can't disagree, and the layouts can be tested without Skia |
| Video resizing: Mediabunny (WebCodecs) in the browser, and a local Android Expo module on Media3 Transformer | Everything stays on the device, so the Privacy Policy and Play data safety answers are unchanged (the phone uses the system photo picker and writes to Movies/EZMorph through MediaStore, so no new permission). Mediabunny is MPL-2.0 and used unmodified. Web: MP4 only where the browser has an H.264 encoder, else WebM; input capped at 500 MB because the result is built in memory. Android: MP4 (H.264, AAC) only, since Transformer writes MP4; the module is app code in `modules/ezmorph-video` (not a library such as FFmpeg-Kit, which is retired); input capped at 1 GB; a bitrate is passed in instead of a quality level, from `qualityBitrate`. A long job can be stopped if Android kills the app in the background (no foreground service yet). iPhone is release 2 |
| AI upload notice is a hint under the AI button, not a sheet (19 December 2026) | The owner accepted the hint, which says the photo is sent to Google's Gemini for that edit only, is not stored by us and is kept briefly by Google. The PRD no longer asks for a sheet |
| A size's `maxKB` is set only where an official page states a limit; `formatNote` says which file types a platform's page lists | The Amazon 10,240 KB limit was in the data but on no Amazon page, so it was removed. "Not listed" is not "refused": the note says what the page names |
| Etsy shop banner is 1600 × 400 and mini banner 1600 × 213 (were 3360 × 840 and 1200 × 300) | Etsy's image page gives 1600 × 400 (big banner) and 1600 × 213 (mini banner) as recommended; ids did not change |
| Original size is the photo's own pixels after rotation and crop, with no border or shadow, capped at 17 megapixels | Compress, Upscale and Crop work on the photo, not on a platform frame; 17 MP is what export and the AI upscaler can handle |
| The desktop layout turns on at 960 px wide, on the web only; the left rail shows icons only under 1,180 px | Layout follows the window, so resizing a browser keeps the open photo, tool and undo history (one editor stays mounted) |
| Sizes are shown as the photo in the size's own shape with a text label, never as platform logos | Platform logos are their owners' brand assets; the look is original |
| Compress compares full quality against the chosen settings; the headline compares against the original file | The slider shows what quality costs; the headline says how much smaller the file got |
| The Compress estimate runs only while Compress is open, after a 600 ms pause, and says "Estimating…" until the new size lands | It encodes on the main thread (about half a second at 12 MP on a PC); a stale size must never show |
| Batch results are not saved to My images: a ZIP on the web, Photos on phones | Batch is a one-off run; photos stay on the device and the project store doesn't grow by 50 at a time |
| A tool picked in the side rail with no photo open goes to Home, which asks for a photo and then opens that tool | The rail never opens an empty editor |
| Icons come from `@expo/vector-icons` (Ionicons outline) | Pure JavaScript: no new native module and no `react-native-svg` |
| `expo-asset` is a direct dependency | Home imports it for the sample photo; `expo` already requires the same version |
| State for screen readers is set with `aria-*` props through `src/components/a11y.ts`, which also sets the native prop | react-native-web 0.21 drops `accessibilityState` and `accessibilityValue`; React Native has no `aria-pressed` or `aria-current` |
| On web every slider is a real `<input type="range">` (`SliderRow.web.tsx`) | The slider library renders an unfocusable `View` on web, so no keyboard could reach it |
| Field borders and slider tracks use `Colors.control` (`#66808C`), pinned at 3:1 in `contrast.test.ts` | The old line colour was 1.2 to 1.5:1 against its surface |
| Dark page background, scrollbar and `color-scheme` are injected by `focusRing.web.ts`, not a `+html.tsx` | With `web.output: "single"` Expo serves one SPA `index.html` and ignores `+html.tsx`; first paint before the bundle runs is still white until a `public/index.html` exists |
| Rail page links use `router.navigate` with `dangerouslySingular` | Repeated rail clicks stacked duplicate screens, each with live window listeners |
| Batch stops after the current photo once finished results hold 400 MB and says so | Results are kept as base64 in memory until downloaded; a 50-photo Original-size run could exhaust a tab |
