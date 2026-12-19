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
| Preset sizes carry a `source` link and are not `checked` until someone verifies them | A wrong platform size would be published as fact |
| A custom size is stored in pixels; inches and cm are only for typing and reading | An export is always whole pixels, so 1234 × 567 can't drift through unit rounding |
| Copy to clipboard always writes a PNG, whatever format is chosen | Browsers accept only PNG on the clipboard; Export keeps the chosen format and size limit |
| Photo pan is stored as -1 to 1 of the photo's overflow, not in pixels | It stays in range when the zoom, border or output size changes, and the preview matches the export |
| Border styles are plain SVG path data scaled by the border width | The preview and the full-size export draw the same picture, and the shapes can be unit tested without Skia |
| "Under N KB" export lowers quality only (92 down to 40) and never shrinks the picture | The output keeps the exact pixel size the user chose; if it can't fit, the app says so |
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
