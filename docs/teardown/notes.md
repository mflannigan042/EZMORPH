# Teardown notes: instasize.com (captured 2026-12-17)

The source copy is not in the repo (third-party code); refetch the URLs in `MANIFEST.md` if needed. `MANIFEST.md` is the record: 79 files, 7,776,127 bytes, one gap (`/manifest.webmanifest`, HTTP 404, so there is no PWA manifest).

## How the bytes break down (Observed, from the manifest and module index)
| Group | Bytes (approx.) | What it is | Read how |
|---|---:|---|---|
| Home HTML | 503,855 | Server-rendered Next.js page with inline flight data (`self.__next_f`) | Parsed: meta, JSON-LD, asset list, markdown |
| Locale dictionaries | about 3.0 MB | 13+ language copies of one `{"top.openMenu":...}` dictionary (editor strings) plus tool-page FAQ dictionaries | Keys and the English copy skimmed; other languages identified |
| HEIC/PDF decoder bundle | 1,351,743 | `0bqiksk3gq7fy.js`, libheif-style decoder and PDF code | Identified, not read |
| PostHog | about 295,000 | `0c0hxoamwjsbw.js`, `16xs5_cxj0sp3.js` | Identified |
| React DOM, Next runtime, router | about 450,000 | `1jsosddkbw--v.js`, `43k48bk7-uht7.js`, `3li-gawjyenvl.js`, `turbopack-*.js` | Identified |
| Font Awesome 6 icon data | about 110,000 | `08_38x9llc-qa.js`, `3mp31oyi8iw82.js`, `30rcw93v6orsw.js` | Identified |
| Radix UI, dropzone, compare slider, Lucide, Better Auth client, Sentry-style code | about 250,000 | many small modules | Identified by signature |
| **First-party product code** | **about 600,000 after removing the above** | editor, presets, compositor, paywall, home, tool pages | Read in full for the modules listed under "Read" below; rest listed as pending |

Stylesheets: `1saui_ue3nj_y.css` (223,017 bytes, Tailwind v4 output, 2,087 utility rules) and `2jax1z7g34_6c.css` (10,168 bytes, Font Awesome 6). Both read: theme, base, custom rules and keyframes in full; utility rules counted.

## Read in full (first-party)
`00cgvv…` modules 93346 (compositor + export), 335914 (shadow geometry), 948430 (fill maths), 3008 (marketplace presets), 368564 (shadow engine); `39z_lun…` 265246 (editor presets, layer maths) and 373812 (home, first 29,800 chars); `105c3ae…` 126060 (AI-chat input and upload); `309tf…` 929204, 113695, 523524, 666566, 441720, 188106 (paywall, plans, pending checkout); `1_au3hm…` 388486, 184896 (attribution, iOS handoff test); `1d6865…` 672482 (AI referral); `0o--9lu…` 802514 (pending-request store, quick prompts); `0i46aw…` modules 746550, 654556, 690966, 138625, 97602, 709007, 912140, 633452 (hero visuals, uploader, pricing table); plus FAQ answers in `1zwe5m…`.

## Read in step 3 (after the source was saved)
- `39z_lun…:508136` backdrop presets: 27 "looks" in 4 categories (marketplace 9, studio 6, lifestyle 6, social 6). Each = format id + fill (colour or CSS gradient) + shadow preset (none/soft/hard/floating) + intensity + direction (default 125 degrees) + fill % (62-85) + y offset + optional reflection and logo slot. Format table: post 1080x1080, portrait 1080x1350, story 1080x1920, product 2048, amazon 2000, etsy 2700x2025, ebay 1600, poshmark 1200x1600, depop 1200, mercari 1200, 4:3 1600x1200, pin 1000x1500. Preview uses CSS `drop-shadow` and `-webkit-box-reflect`.
- `39z_lun…:407243` home uploader: react-dropzone, one file, HEIC decode with fallback through `createImageBitmap` + canvas re-encode (PNG for png/webp/gif, white-filled JPEG 0.92 otherwise), hands the file to `/resizer` through a blob URL and query string (`url, imageName, fileSize, mimeType, width, height` plus ad ids `cid, kw, gclid`). On mobile web it opens the "3x faster on our iOS/Android app" modal first. Sample photos offered as four 40 px thumbnails ("No photo? Try one").
- `39z_lun…:695060` recent-sessions strip: cards with preview, title, "format · edited" line, lazy IntersectionObserver analytics.
- `2ks40m4v8…:849470` tool catalogue: 27 tools in 5 groups (product, clothing, edit, resize, creative), each with href, optional pre-selected upload option, before/after image and alt text. Shows the product is a tool marketplace, not one editor.
- `105c3ae…:546038` app-download modal: three variants (generic "Your image is ready. Want more?", HD-download gate with a low-res free fallback, upscale prompt). Focus trap, Escape closes, backdrop click closes; the generic card variant can make the whole card a store link and then has no close button (matches the "can't close the pop-up" reviews). **Observed.**
- `105c3ae…:126060` AI chat input and upload box (read earlier, 21 KB).
- `0n5d17…:733209` is the tailwind-merge library (class conflict resolver), not an app store. Library. `31kr82…:236254` was not found as a module id in the saved chunks; the FAQ and pricing copy was taken from the page HTML and the `1zwe5m…` FAQ objects instead. Gap.

## Still not read line by line
`1zwe5m…` (574 KB tool-page copy and FAQs; sampled for privacy and limits answers only); the PostHog event name table; i18n dictionaries in 12 languages beyond the English one; library bundles listed above.

## Notes by topic
**Structure.** Next.js App Router, pages are server-rendered then hydrated. JSON-LD `SoftwareApplication` carries `ratingValue 4.7`, `ratingCount 326833`, `operatingSystem iOS` (Android missing from the markup). `hideNav` route list in module 271289: `/login`, `/resizer`, `/library`, `/brand-kit`, `/measure` (editor routes hide the site nav).

**Free tools run in the browser.** FAQ copy on bulk resizer, cropper and converter pages says decoding, resizing and ZIP creation happen locally and files are not sent to an Instasize processing server. The AI chat box is different: it is a web "front door" to the app (see handoff).

**Editor model (module 265246).** Layers: `image`, `text`, `sticker`, `logo`, `background`, `shadow`. Presets grouped `suggested`, `platform`, `marketplace`, `more`; 14 hand-written social presets plus 28 marketplace presets turned into editor formats, plus `original` (dynamic, capped at 4096 px on the long side) and `custom`. Switching format re-lays out layers: marketplace formats centre the product at the platform's fill percent on a white background; other formats scale up to 1.9x with 4-96% clamps.

**Export (module 93346).** `canvas.toBlob` with `image/jpeg` at 0.92 by default; PNG when the background is transparent. Size-limited marketplaces run the quality loop in module 3008: start at preset quality (90-92), subtract 8 until under `maxBytes` or quality 40.

**Backgrounds and shadows.** Blur background via `ctx.filter = blur()` with a fallback that downsamples then upsamples when `filter` is unsupported (Safari-style fallback). Shadows: three presets (soft, hard, floating) built from "cast", "pool" and "contact" components with per-pixel ground-line analysis on an 800 px alpha mask. All on canvas.

**Money.** Trial constant 3 days (`B:3`). Paywall reasons: `daily_limit`, `not_enough_left`, `premium_model`, `wall`, `first_result`, `welcome`. Free AI credits reset at midnight UTC; paid reset on billing date. Pending checkout survives sign-in via sessionStorage with a 30-minute stale limit. Plan tiers `pro`, `ultimate`, `max` differ by simultaneous generations (2, 4, 8) and support.

**Handoff.** `388486`: iOS visitors with a Google click id (`gclid`, `gbraid`, `wbraid`) who are signed out are routed to an app-download modal for background remover and object removal. `184896`: PostHog flag `paid-ios-direct-download` (control vs direct). AI chat input shows "This tool is 3x faster on the app" modal on mobile web and stores the request in IndexedDB `llm-redirect-db` for the app.

**Analytics and consent.** PostHog (`us.i.posthog.com`), Vercel Analytics, GTM-style `dataLayer`. Consent keys `is_consent_choice`, `is_consent_region` (`granted` / `granted-default`). AI referral landing detects chatgpt.com, perplexity and similar and sets a cookie only after consent.

**Accessibility.** Positive: dropzone has `role="button"` and aria-labels, compare slider has ARIA slider semantics with keyboard arrows, tablist uses `aria-selected`, `sr-only` live alert region. Negative: viewport `maximum-scale=1`; FA reduced-motion only; no dark mode; mixed text sizes `text-[10px]`/`[11px]`.

**Faults.** Contradictory upload limits (50 MB vs 10 MB); free resizer outputs JPG only; AI chat and several tools are app-gated on mobile web; JSON-LD omits Android; tool pages ship all 13 locale dictionaries as lazy chunks (good) but the 1.35 MB decoder is the single largest download.
