# EZMorph PRD

> **Pricing changed again on 30 December 2026.** Free $0, Pro $12.99 a month or $79.99 a year, Max $29.99 a month or $199.99 a year; Ultimate is gone, and Free has some filters, some themed borders and batches of 10. This replaces every EZMorph price, plan and AI allowance below, including the Plans tables; `docs/DECISIONS.md` has the decision.
>
> **Pricing changed on 19 December 2026.** EZMorph now has a Free plan and three paid monthly plans (Pro $39.99, Ultimate $59, Max $259), with no trial, yearly or lifetime plan, and sign-in is required but a purchase is not. Anything below that still describes the paywall-first model, the 3-day trial, Yearly or Lifetime is historical; the Plans table in Part A wins.
>
> **This is the main PRD for EZMorph.** Part A is the record of decisions already made: goals, plans, flow, build status and requirements. Part B is the research from the 17 December 2026 teardown of Instasize. It was first written for a separate prototype called "Framewell" with a free core and no account. On 18 December 2026 Part B was rewritten to the paywall-first model (sign-in, then paywall with a 3-day trial, then editor; no free tier and no guest mode), so it now describes EZMorph. Statements labelled **Observed** are still facts about Instasize and were not changed. Where Part B disagrees with Part A or `CLAUDE.md`, they win. Two differences remain:
>
> | Part B says | EZMorph actually does |
> |---|---|
> | Light and dark themes, orange accent, Fraunces/Inter fonts (section 7.2, `PRD-appendix/tokens.md`) | Dark theme only, with the brand tokens in `src/constants/theme.ts` and `docs/brand/`. Keep the no-purple rule. |
> | Name and bundle ids are placeholders | `com.ezmorph.app` for iOS and Android. |
>
> Requirement IDs: Part B section 6 has its own FR-1 to FR-18 (features). Part A has FR-1 to FR-12 (access, billing, AI). Feature pull requests cite Part B's IDs unless they say Part A.
>
> Still valid and worth using: the competitor findings (sections 2, 9, 10, 11), the review analysis (section 15 and `PRD-appendix/reviews.md`), the weaknesses and opportunities (section 16), the Play Store and iOS launch plan (section 14), the code-cleanup checkpoints (section 17), and the size presets and "under N KB" export, which are now in the editor. Section 15 notes that Instasize's reviews hate paywalled basics and surprise charges. EZMorph's paywall-first model carries that risk, so treat clear pricing, a store-managed trial, and an easy cancel link as launch requirements.

---

## Part A. Decision record (authoritative)

Written on 14 December 2026 from `CLAUDE.md`, the README and the code, and kept up to date since. It records decisions already made. Where it disagrees with `CLAUDE.md`, `CLAUDE.md` wins and this file gets fixed. Where Part B disagrees with Part A, Part A wins.

### Overview

EZMorph fits a photo to a social feed without cropping it, then styles it with borders, filters, text, stickers and AI tools. One Expo codebase builds the web, Android and iPhone apps.

Slogan: "Easy Editing. Extraordinary Results." US only, English.

### Goals

- Release 1: the web app and the Android app on Google Play, with the AI tools in it.
- Release 2: the iPhone app and Sign in with Apple, once the Apple Developer account is paid for.
- Every user signs in. There is a Free plan and three paid plans; there is no guest mode.
- Ordinary editing stays on the device.

### User flow

Onboarding (its last step offers the plans, with Continue for free), sign-in, editor. The plans screen (`/paywall`) is optional.

### Plans

| Plan | Price | AI tools | AI edits a month | AI edits at once |
| --- | --- | --- | --- | --- |
| Free | $0 | no | 0 | 0 |
| Pro | $39.99 a month | yes | 60 | 2 |
| Ultimate | $59 a month | yes | 150 | 4 |
| Max | $259 a month | yes | 500 | 8 |

**Changed 19 December 2026 (owner decision).** The earlier plans (Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150) and the paywall-first, no-free-tier model are gone. Free covers core editing and batch resize (plus Collage, and Video on the web); the paid plans add the AI tools, a larger monthly allowance and more AI edits running at once. There is no trial, yearly or lifetime plan. Edits reset on the 1st (UTC) and a failed edit is given back. There are three RevenueCat entitlements, `pro`, `ultimate` and `max` (the plan is the highest active one); in Firestore, `pro` is true for any paid plan and `plan` says which. The app checks the entitlement, never a product ID. The monthly allowances and the at-once limits are the defaults chosen with the owner and live in `src/constants/plans.ts` and `functions/src/plans.ts`. "AI image and video models" and "AI chat editing", which Instasize advertises on its paid plans, are **not built** and are not advertised.

### What's built and what's left

Status on 17 December 2026. "Built" means the code exists; it doesn't mean it has been tested on a phone or deployed.

| Story | State | Left for release 1 |
| --- | --- | --- |
| As a user I can size a photo for a platform without cropping (348 sizes in 89 destinations with search, and custom) | Built. The 55-size picker was driven in a web browser on 17 December; the 19 December library and search were driven in Chrome (search for "steam" and "1080x1350", the destinations from the brief) | Device test. Only 17 of the 55 older sizes are marked `checked`; none of the library sizes is, and the picker says "Not yet compared" |
| As a user I can export a JPG under a file-size limit (100 KB, 200 KB, 500 KB, 1 MB; 1 KB = 1,024 bytes) | Built, unit-tested, driven in a web browser on 17 December (3840×2160 at 100 KB gave 102,082 bytes; an unreachable limit gave the "could not get under" message; 1024×1024 at 500 KB gave 413,801 bytes) | Device test. Decided: "100 KB" means 102,400 bytes (FR-10) |
| As a user I can add borders, looks, adjustments, text and stickers, with undo | Built, tried on web | Device test |
| As a user I can split a picture into a 2–10 slide carousel | Built, tried on web | Device test |
| As a user I can come back to a saved project | Built, tried on web | Device test |
| As a user I can export or share a full-size JPG | Built | Device test |
| As a user I can use AI Expand, background removal, background swap and object removal | Built, not tested with a live key (background removal was driven in Chrome with a stubbed reply) | Vertex AI API and role, deploy, live test |
| As a user I can resize or convert up to 50 photos at once, and make a collage | Built 19 December, driven in Chrome | Device test |
| As a user I can resize a video | Built 19 December (`/video`): web driven in Chrome; Android written and compiled but not run on a phone | Run on a real Android phone (new development build), Safari and Firefox check |
| As a web user I can buy a plan and manage it | Built, tested in Stripe test mode | Deploy, then live mode |
| As an Android user I can buy a plan | Built (RevenueCat, `revenuecatWebhook`), not run against Google Play | Play Console products, RevenueCat project, keys, deploy, test on a phone (`docs/android-billing.md`) |
| As a user I can delete my account | Built | Deploy |
| As a visitor I can read Terms, Privacy and Support | Built | Lawyer review |

### Functional requirements

- FR-1: The editor, projects and settings screens open only for a signed-in user with `pro`.
- FR-2: `/terms`, `/privacy`, `/support` and `/delete-account` open signed out.
- FR-3: Web Pro access is read from Firestore `entitlements/{uid}`, which only Cloud Functions write.
- FR-4: Android purchases must write the same `entitlements/{uid}` fields (`pro`, `plan`, `status`), because the AI function reads them.
- FR-5: AI allowances are counted on the server in `aiUsage/{uid}`.
- FR-6: An AI result opens as a new project so the original stays.
- FR-7: A photo sent for an AI edit is not stored by us after the result returns. Google Cloud may keep it for a limited time for misuse checks, and does not train on it (Google Cloud Service Specific Terms).
- FR-8: Release 1 sign-in is Google, email and phone. Release 2 adds Apple.
- FR-9: A user can report an offensive or harmful AI result inside the app (Google Play requires this). The report is text only (tool, reason, short note), never the photo, and is deleted with the account.
- FR-10: A "KB" is 1,024 bytes, so "under 100 KB" means at most 102,400 bytes.
- FR-11: Compress. Export format is JPG, WebP or PNG. JPG and WebP have a quality slider (40 to 100) and an optional file-size limit (presets or a typed 10 to 20,480 KB); with a limit, quality drops only as far as needed. PNG is lossless, so it has no quality or limit. After an export the app shows the file size and what full quality would have been. All on the device.
- FR-12: Enlarge: the AI tab can enlarge a photo 2x, 3x or 4x (result up to 17 megapixels) with Google's Vertex AI upscaler. It makes a photo bigger with more pixels and detail; it is not promised to fix blur. It takes one AI edit from the allowance, a failed one is given back, the model name is a deploy setting (it is a preview model) and an off switch hides it without an app update. The result opens as a new project.

### Non-goals

- A guest mode (use without signing in).
- Markets outside the US, or other languages.
- Ad trackers or selling data.
- Anything in release 1 that needs an Apple Developer account.
- Copying another app's names, screens, text or art.

### Success measures

Not set yet. Decide before launch (see Open questions).

### Open questions

- What numbers would count as a good launch (free-to-paid, plan mix, refunds)?
- The brand board says "Create, Transform, Inspire" and "More than editing. A new way to create." The app uses "Easy Editing. Extraordinary Results." Is the board's wording for marketing, or out of date?
- Is `gemini-nano-banana-3` the right image model name? Only a live AI edit will tell.

### Code cleanup checkpoints

| Checkpoint | Trigger | Scope | Run by |
| --- | --- | --- | --- |
| Per feature | After a feature works | Diff of the changed files | Claude |
| Pull request | Before every pull request | Diff, then tests | Claude |
| Periodic | Every 10 commits or weekly | Whole tree | Claude |
| Launch | Before launch and after the first deploy fix | Whole tree, lint, typecheck, tests, build | Claude, with a human reading auth and payment changes |
| After generation | After a large generated change or SDK upgrade | Whole tree | Claude |

Each run keeps behavior the same and runs the tests before and after.


---

## Part B. Instasize teardown research

Reverse-engineered from instasize.com (captured 2026-12-17), the Instasize App Store and Google Play listings, a 50-review App Store sample and a 20-review Play sample. Labels: **Observed** (seen in code, headers or listings), **Inferred** (my reasoning, stated), **Decision** (our choice). "Not visible from the client" means server or native-app behaviour that the web bundle does not show; nothing was probed.

Evidence paths are relative to this folder (`docs/teardown/`). The downloaded Instasize source files are not in the repo because they are third-party code; `MANIFEST.md` lists every file, size and URL so they can be fetched again.

## 1. Document control

| Item | Value |
|---|---|
| Subject | https://instasize.com (web), Instasize iOS and Android apps (listings and reviews only) |
| Captured | 2026-12-17, plain HTTP GET, no login, no endpoint probing |
| Files saved | 79 files, 7,776,127 bytes (`MANIFEST.md`): home HTML 503,855 B; 37 JS chunks; 2 CSS files (223,017 B and 10,168 B); fonts; robots, sitemap, headers |
| Completeness | Home page and everything it loads: complete. Other routes (`/resizer`, `/library`, `/brand-kit`, `/measure`, tool pages): only the chunks the home page references. |
| Gaps | `/manifest.webmanifest` returned 404 (so no PWA manifest). Native app code, server code and API responses are not visible. Instasize privacy policy was not read. Review samples are small (50 and 20), so percentages are not population figures. Module `31kr82…:236254` was not found; `1zwe5m…` (574 KB of tool-page copy) was sampled, not read in full. Library bundles (React DOM 19, Next.js runtime, PostHog, Radix UI, react-dropzone, react-compare-slider, Better Auth client, Lucide, Font Awesome 6 icon data, tailwind-merge, a 1.35 MB HEIC/PDF decoder) were identified, not read line by line. |
| Method note | The CSS utility layer (2,087 generated Tailwind rules, 198 KB) was counted, not read rule by rule; theme, base, custom rules and all keyframes were read in full. |

---

## 2. Product overview

**What the original is (Observed).** Instasize is a photo editor. The mobile app is the long-running product: social-size resizing, borders, filters, text, collage. The website has pivoted: its home page sells "AI Photo Editor for Creators" aimed at online sellers, with 27 tools in five groups (product photos, clothing, edit and fix, resize and convert, creative) (`2ks40m4v8_enw.js` module 849470). The web resizer cites each marketplace's own help page and a "checked" date for each size (module 3008 in `00cgvv…`).

**Value proposition (Observed, from copy).** One-click platform sizes, quick AI cleanup, no design skill needed.

**Business model (Observed).** Free tier plus Pro $39.99/mo or $299.99/yr, Ultimate $59/mo or $499/yr, Max $259/mo or $2,199/yr on web (Stripe); mobile in-app purchases from $4.99 to $12.99. Trial up to 3 days, card required, $1 hold. Refunds only at their discretion. AI credits metered daily for free users (reset 00:00 UTC) and per billing cycle for paid users (modules 929204, 113695, 523524, 666566 in `309tf…`).

**Scale (Observed).** Site JSON-LD: rating 4.7, 326,833 ratings. Play listing: 1.09 million reviews, 50M+ downloads, "Everyone", data safety "no data shared with third parties".

**What we are building (Decision).** An original app, EZMorph, for the same core job with a different promise: fit a photo to any feed without cropping it, with the price and the charge date shown before any payment, an easy cancel link and no pop-up that cannot be closed. Every user signs in and starts on the Free plan; the paid plans add the AI tools (changed 19 December 2026). Editing, import and export run on the device; only AI edits send a photo to a server, and the app says so first. Ships as a web app and a Google Play app first; iOS follows when the Apple developer account is affordable. One code base.

Tone of our copy: plain, specific, no hype; written through the `human-writing` skill and the Humanizer pass before it ships.

**Product definition (EZMorph, decided 14 December 2026).** EZMorph fits a photo to a social feed without cropping it, then styles it with borders, filters, text, stickers and AI tools. One Expo codebase builds the web, Android and iPhone apps. Slogan: "Easy Editing. Extraordinary Results." US only, English.

**Plans (Decision, replaces the earlier $4.99 and $29.99 hypothesis).**

| Plan | Price | AI tools | AI edits a month | AI edits at once |
| --- | --- | --- | --- | --- |
| Free | $0 | no | 0 | 0 |
| Pro | $39.99 a month | yes | 60 | 2 |
| Ultimate | $59 a month | yes | 150 | 4 |
| Max | $259 a month | yes | 500 | 8 |

**Changed 19 December 2026 (owner decision).** The earlier plans (Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150) and the paywall-first, no-free-tier model are gone. Free covers core editing and batch resize (plus Collage, and Video on the web); the paid plans add the AI tools, a larger monthly allowance and more AI edits running at once. There is no trial, yearly or lifetime plan. Edits reset on the 1st (UTC) and a failed edit is given back. There are three RevenueCat entitlements, `pro`, `ultimate` and `max` (the plan is the highest active one); in Firestore, `pro` is true for any paid plan and `plan` says which. The app checks the entitlement, never a product ID. The monthly allowances and the at-once limits are the defaults chosen with the owner and live in `src/constants/plans.ts` and `functions/src/plans.ts`. "AI image and video models" and "AI chat editing", which Instasize advertises on its paid plans, are **not built** and are not advertised.

---

## 3. Goals, non-goals, success measures

**Goals.**
1. A signed-in user goes from choosing a photo to a saved file at an exact platform size in under 30 seconds. A new user gets from first launch to the editor in under two minutes, with the price and charge date shown before any payment.
2. Remove every top complaint from the reviews (section 15) as a product promise.
3. Keep the door open for search traffic ("resize image to X by Y", "compress to 100 KB"). The app is a single-page app behind sign-in, so those pages would be a separate static site. Not in release 1.
4. A paid product that earns its price: everything in the editor is in every plan, billing is plain, and cancelling is easy, so reviews do not repeat Instasize's billing complaints (section 15).

**Release goals (decided).**
- Release 1: the web app and the Android app on Google Play, with the AI tools in it.
- Release 2: the iPhone app and Sign in with Apple, once the Apple Developer account is paid for.
- Every user signs in. There is a Free plan and three paid plans; there is no guest mode.
- Ordinary editing stays on the device.

**Non-goals for release 1.** Video editing beyond resize and trim (video resizing is built for the web only, see `docs/FEATURES.md`), a template marketplace, AI image generation from text, cloud sync, team features, a public search-traffic site.

**Non-goals (decided).**
- A guest mode (use without signing in).
- Markets outside the US, or other languages.
- Ad trackers or selling data.
- Anything in release 1 that needs an Apple Developer account.
- Copying another app's names, screens, text or art.

**Anti-goals (would be a failure even if it works).** A charge before the user has been told the price and the date; a pop-up that has no close button; a hidden or hard-to-find cancel link; a feature that works for a while and is then locked; an upload of the user's photos without telling them.

**Success measures (targets to validate, not facts).**
- Time to first export under 30 s median.
- Export completion rate over 60% of sessions that open a photo.
- Play rating at or above 4.5 after 200 ratings; no reviews saying "charged without warning".
- Free-to-paid conversion, plan mix, refunds, and the share of reviews that mention billing. Launch targets are not set yet (see section 18). Prices are decided; see Plans in section 2.

**Observed analytics the original uses** (to know what they measure): PostHog events for tool uploads, app-modal show/dismiss/CTA, checkout starts, AI chat input (`368194` event table), referral source cookies. EZMorph has no analytics yet; if any are added they stay few, need consent and carry no photo data.

---

## 4. Users and journeys

**Personas (Inferred from copy and reviews).**
- *The poster* (large share of reviewers): wants a photo to fit Instagram or Facebook exactly, add a border, maybe text. Often a 7-10-year Instasize user who now feels locked out.
- *The seller:* needs marketplace-compliant product photos (white background, 2000 px, under a size limit). The web product targets this person.
- *The occasional fixer:* needs one photo under 100 KB for a form, or converted from HEIC.

**Journey A, first launch, web (EZMorph).**
1. Open the app. First-run screens say what it does and what it costs.
2. Sign in with Google, email or phone.
3. The plans screen (from Settings or Home, or after a paid choice in onboarding) shows the three paid plans and the date of the first charge before payment (Stripe checkout on web, the store's sheet on Android). A person can stay on Free.
4. In the editor, pick a photo (file picker, drag, paste, camera, share into the app). Nothing uploads.
5. Choose a size from the 12 tabs or type exact pixels. Choose Fit (blurred or colour background) or Fill (crop with pan and zoom).
6. Optional: border, looks, text, stickers, adjustments, carousel, AI tools.
7. Export: format, quality or "under N KB". Download or share. An optional, dismissible note can offer the mobile app after export, never before.

**Journey B, phone app.** Same flow. Photo from the library or camera; share sheet at the end; saved projects on the Projects screen.

**Journey C, limits and billing (Decision).** A Free user has no AI edits; the AI and Upscale buttons are starred and locked, and Home links to the plans; a paid user has the monthly allowance and the at-once limit of their plan (Plans, section 2). When the allowance runs out the app says what the limit is, when it resets (the 1st, UTC) and how to upgrade, with one close button. Settings shows the plan and AI edits used, and "Manage subscription" opens the Stripe portal on web. We never take a card ourselves.

**Journey D, sign-in methods (Decision).** Release 1: Google, email and phone. Release 2 adds Apple. There is no guest path.

**Original's journey (Observed).** Home → upload (HEIC decoded in the browser, fallback re-encode) → blob URL handed to `/resizer?url=…&width=…&height=…&gclid=…` → editor. On mobile web, an app-download modal appears first (`407243`). For signed-out iOS visitors from Google ads using the background remover, the modal can send them to the App Store directly (module 388486; A/B flag `paid-ios-direct-download`, module 184896).

---

## 5. Information architecture

**Original routes (Observed from `hideNav` list, hrefs and links):** `/`, `/login`, `/resizer`, `/library`, `/brand-kit`, `/measure`, `/batch`, `/create`, `/tools/*` (background-remover, image-compressor, image-converter, image-size-converter, jpg-resizer, photo-filters, collage-maker, profile-picture-maker, ai-image-expand, image-upscaler, unblur-image, text-remover, remove-object-from-photo, photo-restoration, colorize-photo, acne-remover, product-staging, product-video-maker, ai-fashion-model-generator, ghost-mannequin-generator, flat-lay-photo-maker), plus SEO landing pages per platform and per file size. Nav hides on `/login`, `/resizer`, `/library`, `/brand-kit`, `/measure`.

**EZMorph routes (Observed in `src/app`, 18 December 2026).**

| Route | Purpose | Auth |
|---|---|---|
| `/` | Entry only: sends the user to the first step they have not finished (onboarding, sign-in, editor) | none |
| `/onboarding` | First-run screens | none |
| `/sign-in` | Google, email or phone (Apple in release 2) | none |
| `/paywall` | Plans, charge date, checkout, and the current plan with Manage subscription | signed in |
| `/editor` | The editor: size, fit, border, looks, text, stickers, carousel, export, AI tools | signed in with `pro` |
| `/projects` | Saved projects | signed in with `pro` |
| `/settings` | Account, plan, AI edits used, manage subscription, sign out, delete account (opens as a modal) | signed in with `pro` |
| `/terms`, `/privacy`, `/support`, `/delete-account` | Policies, help and account deletion | none |

Navigation is a stack with no tab bar. Size pages ("Instagram post size", "compress to 100 KB") and a public landing page are not in the app. They would be a separate static site (section 14).

---

## 6. Functional requirements

Priority: **C** core (release 1), **S** supporting (release 1 if time), **N** next.

These IDs are Part B's feature IDs. Part A has its own FR-1 to FR-12 (access, billing, AI).

| ID | Requirement | Behaviour and acceptance test | Prio | Evidence / reason |
|---|---|---|---|---|
| FR-1 | Open photo | JPG, PNG, WebP, HEIC (decode on device), GIF first frame. Accept via picker, drag-drop, paste, camera roll, share-into-app. Reject others with a clear message. Max 100 MP; warn above 40 MP. Test: open each type, see size shown. | C | Original accepts JPG/PNG/WebP/HEIC (`407243`, `126060`); contradicts itself on 10 MB vs 50 MB (section 16). |
| FR-2 | Preset sizes | At least 60 presets in groups: Instagram, Facebook, YouTube, TikTok, Pinterest, X, LinkedIn, Snapchat, WhatsApp, Discord, Twitch, Amazon, Etsy, eBay, Shopify, Poshmark, Depop, Mercari, Walmart, print (4x6, 5x7), ID photo. Each preset: name, w, h, safe-zone note, source URL, "checked" date. Test: pick preset, output dimensions equal preset exactly. | C | Instasize's resizer cites official source and checked date (`00cgvv…` 3008); reviewers' top praise is exact size presets. |
| FR-3 | Custom size | Width and height boxes in pixels, with unit toggle (px, in at DPI, cm), lock ratio, swap. Test: 1234x567 exports exactly 1234x567. | C | Review: "no manual pixel input". |
| FR-4 | Fit modes | **Fill** (crop, with pan, pinch/scroll zoom and a one-tap centre anchor), **Fit** (whole photo inside, background = blurred copy, colour, transparent for PNG/WebP), **Stretch** (off by default, labelled). Blur is a clean Gaussian, not a rippled one. Test: portrait photo into 1:1 at each mode shows no distortion except Stretch. | C | Reviews: no centred anchoring, ugly rippled blur. Original blur via `ctx.filter` with a downsample fallback (`93346`). |
| FR-5 | Border and frame | Solid, gradient, thickness and corner radius, optional inner photo scale, with 20 hand-made styles. Test: 40 px border changes content area and export size stays exact. | C | Reviews: borders loved; white border removed on Android. |
| FR-6 | Text | Add text with 8 open fonts, size, colour, alignment, outline and shadow, drag/rotate/pinch. Test: text stays inside the exported frame at the same relative position. | S | Original has text layers (`265246`). |
| FR-7 | Adjust and filters | Brightness, contrast, saturation, warmth, sharpness, vignette; 21 original filters in 5 families (hand-written shaders, no copied LUTs), and exposure, tint, clarity, fade and grain. Test: values round-trip and export matches preview within tolerance. | C | Play listing "130+ filters"; reviewers like filters. |
| FR-8 | Export | Format JPG, PNG, WebP. Quality slider. **Target file size** ("under N KB") using a quality search that lowers quality in steps until under the limit. If the limit still cannot be met, the picture is never shrunk: the app keeps the exact size and says how small it got (DECISIONS). Shows final size and dimensions before saving. EXIF orientation applied; location data stripped by default. Test: "under 100 KB" returns a file under 100 KB or says exactly why not. | C | Original loop: start at preset quality, minus 8 per step, floor 40 (`00cgvv…` 3008). We add a reported failure and no dimension step. |
| FR-9 | Save and share | Web: download. App: save to gallery, share sheet. Copy to clipboard on web. File name from original + preset. Test: file lands in gallery with correct dimensions. | C | |
| FR-10 | Undo/redo and reset | 60-step history in memory, "reset to original" with confirm. | S | |
| FR-11 | Recents | Last 12 exports as thumbnails with settings, stored on the device only. "Edit again" restores the settings. | S | Original has a recent-sessions strip (`695060`). |
| FR-12 | Batch resize (pro) | Pick up to 50 photos, one preset (or each photo's own shape), export as a zip (web) or to the gallery (app). Built 19 December. Test: 5 photos on web, all exact; 20 not run. | C | Original lists "batch 200" on free but the resizer says one at a time (inconsistent). |
| FR-13 | Remove background | Built 19 December as the AI `cutout` tool (Gemini draws the subject on green, the device makes it transparent; one AI edit). Background swap is the other server-side tool (Part A). An on-device model (web: WASM/WebGPU; app: native module) would cut cost and is a later option, with a clear notice if a server call is ever used. | N | Original's most promoted tool; reviews do not complain about quality, only cost. |
| FR-14 | Upscale and unblur | Enlarge (2x to 4x) is built as Part A FR-12, metered and server-side with a notice. Unblur is not promised. | S (Enlarge built) | |
| FR-15 | Purchases | RevenueCat entitlement `pro` (the app checks the entitlement, never a product ID); store billing on Android/iOS, Stripe on web; restore purchases; clear cancel link. | C (flagged) | Section 10 and 14. |
| FR-16 | Settings | Built: account, plan, AI edits used, manage subscription, default export format, delete local data, restore purchases (phones), sign out, delete account. No strip-metadata toggle: exports never carry metadata. Restore purchases becomes real with RevenueCat. | S | |
| FR-17 | Size pages | Not in release 1. The size picker in the editor (12 tabs) does this job in the app. Public pages ("Instagram post size", "compress to 100 KB") need a separate static site, because the app is a single-page app behind sign-in. | N | SEO engine in original. |
| FR-18 | Consent | Built with the analytics: a prompt where "Allow" and "No thanks" are the same size and style, and the same choice in Settings. Nothing is sent before a choice. Crash reports are not part of it (no personal data, see the Privacy Policy). Widen it if the market widens or ads arrive. | Y | Original uses `is_consent_choice` / `is_consent_region` (`1d6865…`). |

Edge cases to test for every FR: very large photo; very small photo upscaled; panorama (10:1); transparent PNG into JPG (fill colour white); animated GIF; EXIF rotation; out-of-memory (show message, do not crash); user cancels mid-export.

Access, billing and AI requirements are Part A FR-1 to FR-12.

---

## 7. UX and UI specification

### 7.1 Original's design system (Observed from `1saui_ue3nj_y.css`)
- Tailwind v4 output: `@layer properties, theme, base, utilities`; `--color-*` stock palette; blue-600 `#155dfc` primary; slate neutrals.
- shadcn-style variables on `:root`: `--background:#fff`, `--foreground:#121212`, `--primary:#000`, `--secondary:#ffd97a` (yellow), `--radius:1rem`, sidebar tokens.
- Type: Inter with CJK and Thai fallbacks.
- Breakpoints 380, 480, 620, 640, 768, 1024, 1280, 1536.
- Keyframes: `spin`, `pulse`, `enter`, `exit`, `expandModal`, `fadeInContent`, `fadeInUp`, `scroll`, `auth-shell-release`, `shimmer`, `pro-welcome-sweep`, `processing-scan`.
- `prefers-reduced-motion` handled only inside the Font Awesome sheet; no dark theme; viewport meta has `maximum-scale=1` (blocks pinch-zoom).
- Modal pattern: black rounded-32 card, white pill CTA, "Continue on web" ghost button; focus trap and Escape (`546038`).
- The home uploader: grey dashed drop zone, black pill "Upload a photo", "or drag and drop", "PNG · JPG · HEIC".
- AI chat box with typed placeholder cycling through prompts (40 ms per character, 2 s pause) (`126060`).

### 7.2 EZMorph design direction (Decision; Hallmark and ui-ux-pro-max pass to refine before code)
- **One idea:** a contact-sheet, light-table feel. The photo sits on a bright neutral "light table"; the frame (target size) is drawn as a thin, precise guide. Numbers are first-class (tabular mono), because the product's promise is exactness.
- **No purple, violet or indigo anywhere.** Light theme is bright (near-white, warm paper `#FBFAF7`, not grey or brown); dark theme near-black `#0E1012`.
- **Accent:** one saturated accent for the primary action: signal orange `#F2641A` (contrast checked on both themes before use), with a teal `#0F8F8A` as the info colour. Semantic: success `#1B8A4B`, warning `#B7791F`, error `#C23B2A`.
- **Type:** a display serif for headings (Fraunces, OFL), a clean sans for UI (Inter is fine and open; or Instrument Sans), a mono with tabular figures for sizes (JetBrains Mono, OFL). Scale 12/14/16/20/28/40/56. All self-hosted.
- **Spacing and radius:** 4-px grid; radii 6 / 12 / 20; the photo frame has no radius (it is a real rectangle).
- **Motion:** 150-250 ms ease-out for panels; a 400 ms "snap" when a crop locks; no motion at all under `prefers-reduced-motion`.
- **Components:** Preset picker (search + grouped list + recent), size readout ("1080 x 1350 px · 4:5"), crop canvas with handles and grid, segmented control for Fill/Fit, colour swatch row, slider with value, bottom sheet (app) / side panel (web), export sheet with live size estimate, plan card, toast.
- **States:** empty (picker + samples), loading (determinate for batch, skeleton for recents), error (what failed and the fix), offline (editing is on the device; sign-in, purchases and AI edits need a network).
- **Accessibility:** every control has a name; focus-visible ring 2 px; touch targets 44 px; pinch-zoom allowed; contrast 4.5:1 text, 3:1 UI; the crop handles also move with arrow keys; screen-reader text gives the crop size.
- **Copy:** plain English; the paywall sheet states the price in the store currency and has one obvious close button.

Full token table: `PRD-appendix/tokens.md`.

---

## 8. Technical architecture

### 8.1 Original (Observed; versions where visible)
Next.js App Router with Turbopack chunks (`self.__next_f`, `turbopack-*.js`), React DOM 19, Tailwind v4, Inter, Font Awesome 6 Pro kit, Lucide, Radix UI, react-dropzone, react-compare-slider, Better Auth (`/api/better-auth`), Stripe (web checkout), PostHog (`us.i.posthog.com`), Vercel Analytics script, Firebase project `instasize-web-b6744` (storage bucket and a cloud function `referral-match`). 37 JS chunks load on the first view; about 6.2 MB of JS in total across all locale dictionaries; a 1.35 MB HEIC/PDF decoder. Server-rendered pages hydrate on the client; the editor runs on `<canvas>` in the browser. Hosting and CDN clues: Vercel (insights script path `/_vercel/insights/script.js`). Response headers are saved in `instasize.com/source/headers.txt`.

### 8.2 EZMorph stack (Decision; the pasted brief's stack was only a recommendation)

| Layer | Choice | Why |
|---|---|---|
| App framework | **Expo (React Native) + Expo Router + TypeScript strict** | One code base for Android, iOS and web. Web output is `single` (a single-page app), because static rendering would run Skia without CanvasKit. EAS Build makes iOS in the cloud later without a Mac. |
| Image engine | `@shopify/react-native-skia` (CanvasKit on web) draws the preview and the export: borders, blur backgrounds, text, looks. | The saved file matches what was on screen. Skia works on web and phones. |
| Pure logic | Plain TypeScript with no UI imports in `src/features/*` and `src/constants/` (fit maths, size presets, size search, units, layers, history) | Unit-tested with `node --test` and runs the same everywhere. |
| State | One editor document behind an undo/redo history hook (`useHistory`); session and Pro state in `src/lib/session.tsx` | No state library needed. |
| Storage | Saved projects on the device: IndexedDB on web, files on phones (`src/features/projects`) | Photos stay on the device. |
| Billing | Web: Stripe Checkout with Managed Payments, run by Cloud Functions, writing Firestore `entitlements/{uid}`. Android: Google Play Billing through RevenueCat, code built and writing the same `entitlements/{uid}`, not yet run against Google Play (a release build with no RevenueCat key sells nothing). Apple later. | Play and Apple require their own billing for digital subscriptions. One entitlement, `pro`. |
| Backend | Firebase: Auth (Google, email, phone), Firestore (`entitlements`, `aiUsage`, billing records), Cloud Functions (checkout, portal, webhook, account deletion, AI edits, Enlarge, AI reports) | Only Cloud Functions write entitlements, and the AI key stays off the device. |
| Analytics | PostHog (US cloud) through a small client (`src/lib/analytics/`), behind a consent choice, nine events, no photo data. Off until `EXPO_PUBLIC_POSTHOG_KEY` is set. | Few, anonymous events measure the success numbers. See `docs/monitoring.md`. |
| Hosting | Firebase Hosting serves the web export (`dist`) with a rewrite to `index.html` | Single-page app. |
| CI | GitHub Actions: type check, lint and `node --test` for the app; build and `node --test` for the functions | |

**Rejected:** Next.js + Capacitor (WebView editor slower on low-end Android, store review risk), Flutter (new language, weak web SEO story), Next.js site plus a separate native app (two UIs).

**Folder map (as built; see `docs/ARCHITECTURE.md`).**
```
src/app/            Expo Router screens: index, onboarding, sign-in, paywall, editor, projects, settings, terms, privacy, support, delete-account
src/features/       editor (canvas, fit, looks, layers, history, save), sizes, import, projects, ai
src/constants/      theme, size presets
src/lib/            auth, billing, session, firebase-web, storage
src/content/        legal text
functions/src/      checkout, portal, webhook, account deletion, AI edits, Enlarge, AI reports
```

```mermaid
flowchart LR
  U[User photo] --> D[Decode on device]
  D --> E[engine: fit and crop maths]
  E --> R[Render: Skia or canvas]
  R --> X[Export: size search]
  X --> S[Save or share]
  P[RevenueCat] -.entitlement.-> G[Pro gate]
  G -.-> E
```

---

## 9. Code walkthrough (original)

Observed modules (id: file). Full list in `PRD-appendix/functions.md`.

| Module | File | What it does |
|---|---|---|
| 93346 | `00cgvv…` | Compositor: draws background (white, black, blur, colour), image, shadow, then `toBlob` JPEG 0.92 or PNG if transparent. Blur uses `ctx.filter` and falls back to downsample/upsample when unsupported. |
| 335914, 948430 | `00cgvv…` | Cut-out geometry and fill maths (`cutoutBounds`, 85% default product fill). |
| 368564 | `00cgvv…` | Shadow engine: soft, hard, floating; components "cast", "pool", "contact"; ground-line detection on an 800 px alpha mask. |
| 3008 | `00cgvv…` | Marketplace table of 28 marketplaces: width, height, background, fillPct, quality, maxBytes, `limitIsOfficial`, source URL, checked date; export loop `render → if bytes > maxBytes → quality -= 8 (min 40)`. |
| 265246 | `39z_lun…` | Editor formats and layer model. Layers: image, text, sticker, logo, background, shadow. Re-layout on format switch (marketplace: centred at fill %; others scale up to 1.9x, clamp 4-96%). `original` format capped at 4096 px on the long side. |
| 508136 | `39z_lun…` | 27 backdrop "looks" (marketplace, studio, lifestyle, social). |
| 407243 | `39z_lun…` | Home uploader: dropzone, HEIC decode, `createImageBitmap` fallback, hand-off to `/resizer` via blob URL and query string. |
| 929204, 113695, 523524, 666566, 441720, 188106 | `309tf…` | Paywall copy by reason (`daily_limit`, `not_enough_left`, `premium_model`, `wall`, `first_result`, `welcome`), trial constant 3 days, plan tiers, pending checkout in `sessionStorage` (30 min). |
| 388486, 184896 | `1_au3hm…` | iOS attribution experiment and `paid-ios-direct-download` flag. |
| 672482 | `1d6865…` | AI-referral detection, consent-gated cookie. |
| 802514 | `0o--9lu…` | IndexedDB `llm-redirect-db` store `pending-requests`; quick-prompt tables. |
| 546038 | `105c3ae…` | App-download modal (three variants). |
| 126060 | `105c3ae…` | AI chat/upload input. |
| 849470 | `2ks40m4v8…` | Tool catalogue (27 tools). |
| 695060 | `39z_lun…` | Recent-sessions strip. |

**Event flow (resizer, Observed):** drop file → (HEIC? decode) → read natural width/height → create blob URL → push `/resizer?url=…` → editor loads blob → user picks format → layers re-laid out → export → size loop → download. Not visible: server-side tool endpoints and the native app.

**EZMorph equivalent (Decision):** `fitRect` (`src/features/editor/fit.ts`) returns source and destination rectangles; the renderer draws them; `searchQuality` (`src/features/sizes/targetSize.ts`) runs the size loop. Both functions are pure or take a render callback so they can be tested without a screen.

---

## 10. Data and APIs

**Endpoints seen in the code (Observed; method and payload not visible except where noted):** `/api/account/pro-welcome`, `/api/account/ui-locale`, `/api/account/usage`, `/api/auth/app-session`, `/api/brand-kit`, `/api/checkout`, `/api/consent-region`, `/api/library/active-jobs`, `/api/library/items`, `/api/measure`, `/api/plans`, `/api/seller-templates`, `/api/better-auth/*`. Third-party: PostHog capture, Stripe checkout, Firebase storage.

**Client storage (Observed).**

| Store | Key | Value / lifetime |
|---|---|---|
| localStorage | `is_consent_choice` | consent state |
| localStorage | `is_consent_region` | `granted` or `granted-default` |
| localStorage | `mc-v3-session` | session hint |
| localStorage | `is_recent_sessions_hint` | recent sessions flag |
| sessionStorage | `is:pending-checkout` | pending plan; stale after 30 minutes |
| IndexedDB | `llm-redirect-db` / `pending-requests` | queued AI chat requests for app hand-off |
| Cookie | referral source | set only after consent |

**EZMorph data (Observed in `functions/src` and `docs/ARCHITECTURE.md`).** Firestore: `entitlements/{uid}` (`pro` = any paid plan, `plan` = pro, ultimate or max, `status`; written only by Cloud Functions), `aiUsage/{uid}` (monthly AI edit count and edits in flight), billing records (Stripe customer), and text-only AI reports (deleted with the account). Cloud Functions: `createCheckoutSession`, `createPortalSession`, `stripeWebhook`, `deleteAccount`, AI edit, Enlarge and report functions. On the device: saved projects (IndexedDB on web, files on phones) and a small local store for sign-in state. Photos are never stored by us. Web reads the entitlement from Firestore. Android must write the same fields (Part A FR-4); RevenueCat is planned and not wired.

---

## 11. Third-party services

| Service | Original | EZMorph |
|---|---|---|
| Analytics | PostHog, Vercel Analytics, GTM-style dataLayer | PostHog US behind a consent choice, nine anonymous events (built, off until the key is set) |
| Payments | Stripe (web), Apple/Google (apps) | Stripe Checkout with Managed Payments (web); Google Play Billing through RevenueCat (Android, built, untested against Google); Apple later |
| Auth | Better Auth | Firebase Auth: Google, email, phone (Apple in release 2) |
| Fonts/icons | Inter, Font Awesome 6 Pro, Lucide | Self-hosted OFL fonts; own icon set |
| Storage | Firebase | Firestore for entitlements, usage and reports; no photo storage |
| Error tracking | Sentry-style code in bundle | Sentry with scrubbing (built, off until the DSN is set; source maps not wired) |
| Ads | Google Ads attribution (`gclid`, `gbraid`, `wbraid`) | none |

---

## 12. Security and privacy

**Original (Observed, passive).** Response headers are in `source/headers.txt`; CSP and security headers were reviewed there. The consent gate exists for referral cookies. The viewport locks zoom. Photos for the free web tools are processed in the browser, and the FAQ says so ("Decoding, resizing, and ZIP creation happen in your browser") (`1zwe5m…`). AI tools send images to a server (not visible). The app-download funnel passes ad click ids in query strings.

**EZMorph requirements (Decision).**
- Editing, import and export run on the device. Only AI edits (including Enlarge) send a photo, and the app says so first. Test: the network log during a non-AI edit shows no request carrying image data.
- Strip location (GPS) metadata on export by default.
- Sign-in uses Firebase Auth (Google, email or phone). We never handle card numbers; Stripe and the stores do. Account deletion removes the account and its data (Part A, `/delete-account`).
- Any AI call that uploads says so with a plain hint under the AI button before it happens (decided 19 December 2026: a hint is enough, there is no sheet or extra confirm step). We do not store the photo after the result returns; the privacy policy also states Google's own retention (Part A FR-7).
- Secrets: only public SDK keys in the client. The Gemini key and Stripe secrets live in Cloud Functions secrets; no private keys in the repo; `.env.example` lists names only.
- Play Data safety form completed truthfully (section 14).
- Children: product is for everyone; no ads, no tracking of children; policy states this.

---

## 13. Performance

**Original (Observed).** 37 JS chunks on the home page; 6.2 MB total JS including 13 language dictionaries loaded lazily and a 1.35 MB HEIC/PDF decoder; Font Awesome icon data about 110 KB; PostHog about 295 KB. First load is heavy for a "resize a photo" tool. Image tool pages load a drag-drop library and a compare slider before the user acts.

**EZMorph budgets (Decision).** Web home: under 150 KB JS gzip before interaction; editor chunk loaded on demand; HEIC decoder loaded only when a HEIC file is chosen; fonts subsetted and `font-display: swap`. Editor interaction under 100 ms per drag at 12 MP on a mid-range phone, by rendering a downscaled preview and the full-size image only at export. Export of a 12 MP photo under 3 s on a 2022 mid-range Android. Memory: never hold more than two full-size bitmaps.

---

## 14. SEO and accessibility; Play Store and iOS launch plan

### SEO and accessibility
**Original (Observed).** JSON-LD `SoftwareApplication` with rating 4.7 and 326,833 ratings, `operatingSystem: iOS` only. Long tail of platform and file-size pages. Accessibility strengths: dropzone has role and labels, compare slider has keyboard semantics, `sr-only` alerts. Faults: `maximum-scale=1`; small 10 and 11 px text; reduced motion only in one sheet; no dark theme.
**EZMorph (Decision).** The app is a single-page app behind sign-in, so release 1 has no crawlable size pages. The public routes (`/terms`, `/privacy`, `/support`, `/delete-account`) get a title and a description. A static site with size and file-size pages (unique H1, title and description, canonical URLs, sitemap, `robots.txt`) is a later option. WCAG 2.2 AA target; the `design-skills:accessibility-audit` runs before delivery.

### Google Play launch plan (Decision; fees and rules to re-check on the day)
1. Play Console developer account: one-time $25. New personal accounts normally must run a **closed test with at least 12 testers for 14 days** before production access (rule as of my last check; verify in Console).
2. Identity verification, and a phone and email on the account (the owner's step).
3. App listing: name, 80-char short description, 4000-char full description (written through `human-writing`), 2+ phone screenshots (1080x1920), a 512x512 icon, a 1024x500 feature graphic, privacy policy URL (hosted on the web app).
4. Content rating questionnaire; target audience "18 and over" (owner decision, 31 December 2026), answers consistent with no ads; Data safety form that declares what the app collects: email, phone number and user ID (Firebase Auth), purchase history (Google Play Billing), and photos sent for AI edits (processed, not stored by us), with encryption in transit, an account-deletion page, and the in-app AI report. Verify each answer against the shipped build.
5. App bundle (`.aab`) built with EAS Build (`eas build -p android --profile production`); sign with Play App Signing.
6. Subscriptions in Play Console: Pro ($39.99), Ultimate ($59) and Max ($259), monthly, no trial offer; link to RevenueCat entitlements `pro`, `ultimate`, `max`.
7. Closed test → fix → production. Reply to every early review.

### iOS (deferred, kept buildable)
Bundle id, icons, `NSPhotoLibraryUsageDescription` and `NSPhotoLibraryAddUsageDescription` strings, and `app.json` iOS fields are set from day 1. When the $99/yr Apple account exists: `eas build -p ios`, App Store Connect listing, App Privacy "data not collected", subscriptions via RevenueCat, TestFlight, review. No Mac is required for EAS cloud builds.

### Web launch
Domain (Namecheap connector available, the owner's purchase), Firebase Hosting, privacy and terms pages, the Hallmark audit and `sloplint --render` on the live URL, three-width Chrome check. Search Console sitemap submission only if a static site is added.

---

## 15. Reviews: what users loved, what they hated, what we do about it

Sample: 50 most recent US App Store reviews (27 five-star, 20 one-star, 3 other) and 20 Google Play reviews. Counts are counts in this sample.

**Loved (keep):** exact social-size presets; speed and simplicity; borders and filters; long loyalty (7-10 years); good output quality.

**Hated (fix), ranked by frequency in the sample:**

| # | Complaint (sample count) | Our answer |
|---|---|---|
| 1 | Core features, even a plain resize, now locked behind a paywall that used to be free (about 7 App Store reviews and most Play reviews) | Since 19 December 2026 the core editing tools, Batch, Collage and web Video are on the Free plan and stay there; only the AI tools (which cost money per use) need a paid plan, and the plans screen says so before any purchase. Never move a Free tool behind a paid plan after launch; that is the complaint. |
| 2 | "Free 3-day trial" charged $19.99 immediately, refund denied, charged after cancel (about 5) | No trial. The charge date and price are shown before payment; a one-tap "Manage subscription" link; card details stay with Stripe and the stores. |
| 3 | Upgrade pop-ups on every action; close button hard to find (about 4) | No pop-ups while editing; the plans screen is opened by the person (Settings, or See plans on Home). AI limit messages state the limit and the reset date, with one clear close. (The original's modal in `546038` can turn the whole card into a store link with no close button.) |
| 4 | Crash on open or stuck on a purchase screen (about 4) | A billing or entitlement-check failure shows a plain error with Retry, never a blank or frozen screen. Crash-free sessions are a release gate. |
| 5 | Web-to-app hand-off broken; web said free, app wanted payment | Web and app say the same thing: paid, with the same editor, the same presets, one account and one `pro` entitlement. Nothing is sent to the app except an optional link after export. |
| 6 | No manual pixel input; no centred anchoring; ugly rippled blur background | FR-3 and FR-4. |
| 7 | Cannot move purchase to a new phone | Store restore plus RevenueCat restore button in Settings. |
| 8 | Removed features (caption generator; white border on Android) | White and colour borders in every plan on every platform. Captions are a candidate as an AI tool later. |

Short quotes (under 15 words each) are in `PRD-appendix/reviews.md` with date and rating; no names are kept.

---

## 16. Weaknesses and opportunities (ranked by value)

| Rank | Weakness in the original (evidence) | Opportunity for us |
|---|---|---|
| 1 | Paywall on the core job (reviews; web copy says "manual editing is free forever" while the app gates it) | Be honest about it: plain prices, no trial, easy cancel, and every editing tool on Free. |
| 2 | Upsell pop-ups with no close (`546038`) and an app-download modal before the web tool on mobile (`407243`) | The only gate is the AI tools' paid plan, and it is shown only where the person taps an AI tool. No app-download interstitial; one optional note after export. |
| 3 | Conflicting limits: "up to 50 MB" vs "up to 10MB" on the resizer; "batch 200" vs "one image at a time" | One limit, shown once, true. |
| 4 | Free output is JPG only on the resizer | JPG, WebP and PNG in every plan (Part A FR-11). |
| 5 | Viewport blocks pinch-zoom (`maximum-scale=1`) | Allow zoom; accessibility is a feature. |
| 6 | Heavy first load (37 chunks, large decoders) | Lazy-load decoders; budgets in section 13. |
| 7 | JSON-LD lists iOS only; no PWA manifest (404) | Valid structured data and an installable web app. |
| 8 | No dark theme; stock palette (blue, slate) | Own palette and dark mode, no purple. |
| 9 | Web hand-off funnel built to push app installs | Be useful first; ask second. |
| 10 | Billing complaints dominate low ratings | Plain pricing, no trial, easy cancel. |

---

## 17. Clone plan

**Keep:** exact size presets with named sources and checked dates; the quality-stepping export loop; HEIC support; recents strip; before/after compare; the SEO long tail (later, as a separate static site); a consent gate (only if analytics or non-US users arrive).

**Change:** the money model (Instasize: a free tier, then a paywall that grew; EZMorph from 19 December 2026: a Free plan with the AI tools as the paid line, Pro, Ultimate and Max at $39.99, $59 and $259 a month, no trial); one limit; export formats; blur quality; hand-off behaviour; palette; typography; purchase flow.

**Add:** unit and DPI input; centre anchor; target file size with honest failure message; strip GPS; editing on the device; dark mode; keyboard crop; our own filter set; restore-purchase button; plain-language terms.

**Drop:** the 27-tool marketplace in release 1 (focus on the one job); AI chat box; ad-click-id plumbing; app-download interstitial.

**Originality plan.** New name (placeholder "EZMorph"; check trademark and domain before the store listing), our own logo and icon set, our own filters written as code, our own sample photos or CC0 ones with credits, our own copy, open-licence fonts. No Instasize asset, string, colour palette or layout is reproduced. Preset sizes are public platform facts; each is re-verified against the platform's own help page and dated, not copied from Instasize's table.

**Pricing (Decision, replaced 19 December 2026).** Free $0, Pro $39.99, Ultimate $59, Max $259, all monthly with no trial (earlier decision of 14 December: Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150; retired). The Plans table in section 2 has the AI allowances. Instasize's web plans run $39.99 to $259 a month (section 2) and its mobile purchases $4.99 to $12.99, so the monthly price sits within its mobile range. The pasted brief's $49 a month is not used. Run a store price test after launch.

**Build status** is in Part A, "What's built and what's left".

**Milestones.**
1. M0 (done): teardown, PRD, sign-in, paywall, Stripe on web, the editor, AI tools, 55 sizes and "under N KB" export.
2. M1: the remaining feature rows in section 6, an accessibility pass, and device tests on a phone.
3. M2: deploy Firebase and Stripe live mode; RevenueCat and Google Play Billing; Play closed test (12 testers, 14 days); listing assets.
4. M3: Play production and web launch.
5. M4: batch and on-device background removal. iOS when the account exists. A static size-pages site if search traffic is wanted.

**Acceptance tests the clone must pass (release 1).**
- Part B FR-1 to FR-5, FR-8, FR-9 and FR-15 pass their tests, and the sign-in, paywall, editor flow works on web and Android (Part A FR-1).
- `npm run typecheck`, `npx expo lint` and `npm test` pass; the web export builds.
- Chrome at 390, 768, 1280: open photo → preset → fit → export, console clean, keyboard path works, the dark theme is readable, reduced motion respected.
- Network log shows no image upload during a non-AI edit.
- Accessibility audit: no AA failures on core flow.

**Code cleanup checkpoints** (per the repo rule):

| When | Scope | Who | Tool |
|---|---|---|---|
| After each feature (FR-x) | diff of that feature | me | `code-cleanup` skill |
| End of each milestone | whole `src/` | me, reviewed by the owner on request | `code-cleanup` skill, then tests |
| Before every pull request | diff vs main | me | `code-cleanup` + `code-review` |
| Every 10 commits or weekly | whole tree | me | `code-cleanup` |
| Before the Play closed test and before launch | whole tree, with auth/billing code read by a human | the owner reads `purchases.ts` | `code-cleanup`, `security-review` |
| After the first production hotfix | touched files | me | `code-cleanup` |
| After a large generated change or SDK upgrade | whole tree | me | `code-cleanup`, then tests |
Rules: tests, lint, type check and build before and after; cleanup in its own commit; never delete or skip a test to get green; log each run in `docs/CHECKLIST.md`.

---

## 18. Open questions and appendices

**Open questions for the owner.**
1. Final name and domain (EZMorph is a placeholder). Namecheap is connected; buying a domain needs your yes.
2. Play Console account: do you have it, or will you create it ($25)? It also needs a closed test with testers; can you recruit 12 people?
3. Expo/EAS account: for cloud Android builds I need you to sign in (I cannot do that for you). Without it I can only verify the web build here.
4. What numbers would count as a good launch (free-to-paid, plan mix, refunds)?
5. Is on-device background removal worth building to cut AI cost, and before or after launch?
6. Languages: English only for release 1 (Part A). Add Spanish and Portuguese later (large Instagram audiences)?
7. The brand board says "Create, Transform, Inspire" and "More than editing. A new way to create." The app uses "Easy Editing. Extraordinary Results." Is the board's wording for marketing, or out of date?
8. Is `gemini-nano-banana-3` the right image model name? Only a live AI edit will tell.

**Appendices.** `PRD-appendix/tokens.md` (design tokens), `reviews.md` (review log), `functions.md` (original module and endpoint table), plus `MANIFEST.md` and `notes.md`. A full preset table was planned and not written; the sizes are in `src/constants/presets.ts`.

**Glossary.** Fit: whole photo inside the frame. Fill: photo covers the frame, edges cropped. Preset: a named target size. Entitlement: the right to use the app (`pro`), held in Firestore. EAS: Expo's cloud build service.
