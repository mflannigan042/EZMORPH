# EZMorph

Photo resize and editing app for iPhone, Android and web, built from one Expo codebase.
Slogan: "Easy Editing. Extraordinary Results." Read AGENTS.md for Expo rules (SDK 58).

Start with `docs/HANDOVER.md` and `docs/CONSTRAINTS.md`. Plan and status: `docs/teardown/PRD.md` (the main PRD: Part A is the decision record, Part B the Instasize research), `docs/ROADMAP.md`, `docs/CHECKLIST.md`. Also `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ENV.template.md`, `docs/brand/`. Update HANDOVER after a change.

## Release plan

- **Release 1 (launch): web app + Google Play (Android).** AI tools ship in it. Nothing in release 1 may depend on an Apple Developer account.
- **Release 2 (later, when the Apple Developer account is paid for): iPhone.** Sign in with Apple (iOS and web), the App Store build, RevenueCat for Apple purchases, and revoking the Apple token on account deletion all wait for it. The iOS code stays in the repo; don't remove it.
- Android purchases go through Google Play Billing with RevenueCat; they must write the same Firestore `entitlements/{uid}` (`pro`, `plan`, `status`) that Stripe does, because Cloud Functions (AI edits) read it.

## Product rules (from the PRD)

- There is a Free plan, but no guest mode on any platform, including web: everyone signs in. Flow: onboarding -> sign-in -> editor. The plans screen (`/paywall`) is optional and reached from Settings and the AI tab. (This replaced the old paywall-first, no-free-tier rule on 19 December 2026 at the owner's request.)
- Plans (all monthly, no free trial, no yearly, no lifetime): Free $0 (core editing, batch resize, collage, web video; no AI tools), Pro $39.99 (AI tools, 60 AI edits a month, 2 AI edits at the same time), Ultimate $59 (150 a month, 4 at once), Max $259 (500 a month, 8 at once). The numbers live in `src/constants/plans.ts` (app) and `functions/src/plans.ts` (server); change both together. Three RevenueCat entitlements: `pro`, `ultimate`, `max` (Max's product is attached to all three, Ultimate's to `ultimate` and `pro`); the plan is the highest active one. In Firestore `entitlements/{uid}` the boolean `pro` means "has any paid plan" and `plan` is `pro`, `ultimate` or `max`; Free has no entitlement. Check entitlements, never product IDs. The tier names Pro, Ultimate and Max and the prices are the owner's choice, modelled on the shape of Instasize's pricing; the wording, screens and assets are our own.
- Sign-in: Google, email, phone (Firebase Auth) in release 1. Apple sign-in is added with the iPhone app in release 2 (App Store rules require it on iOS because Google is offered).
- AI tools (AI Expand, background removal, background swap, object removal) ship at launch via Gemini image models called from the `aiEdit` Cloud Function (`functions/src/ai.ts`, rules in `aiRules.ts`). Free accounts get a `permission-denied` answer and the app shows an upgrade prompt instead of the tools. Paid plans have a monthly allowance (60 / 150 / 500) and a limit on edits running at once (2 / 4 / 8), both enforced server-side in one Firestore transaction on `aiUsage/{uid}` (`running` holds the start times of edits in flight and expires after 150 seconds); a failed edit is refunded and its place freed. The app talks to it through `src/features/ai/`. The AI result opens as a new project so the original stays. The AI tab also has Enlarge (2x to 4x) through the `upscaleImage` function on Vertex AI (`imagen-4.0-upscale-preview`, a preview model: its name and an off switch are deploy settings). Background removal (`cutout`) asks Gemini for the subject on flat pure green and `src/features/ai/chromaKey.ts` (pure, tested) turns the green transparent on the device, so it costs one AI edit and works the same on web and phones. Users can report an offensive AI result from the AI tab (`src/features/ai/ReportAiResult.tsx` -> `reportAiResult` function -> Firestore `aiReports`; text only, never the photo; Google Play requires it).
- Launch market: US only, English.
- Everything is original: never copy Instasize names, screens, copy or assets.
- The Privacy Policy promises: ordinary editing stays on the device; photos sent for AI edits are used only for that edit and we never store them (Google's Gemini API keeps them for a limited time to check for misuse, and does not use them to improve its products only while the key's Google Cloud project has Cloud Billing on); no ad trackers; no selling data. Keep new features consistent with `src/content/legal.ts` (or update it and `LEGAL_UPDATED` in `src/constants/legal.ts`).
- Public routes (`/terms`, `/privacy`, `/support`, `/delete-account`) sit outside the `Stack.Protected` guards and must stay reachable signed out.

## Code layout

- `src/app/` routes only (Expo Router). Access rules live in `src/app/_layout.tsx` with `Stack.Protected`.
- `src/lib/auth/` is the sign-in service: `index.web.ts` uses the Firebase JS SDK (project `ezmorph-a56a4`); `index.ts` (iOS/Android) uses React Native Firebase v27 (modular API) with `GoogleService-Info.plist` and `google-services.json` at the repo root. Email is a link on web and email + password on phones. Apple sign-in: iOS only for now (web needs an Apple Services ID).
- Native modules mean Expo Go can't run the app: use a development build (`eas build --profile development`, profiles in `eas.json`). iOS must keep `useFrameworks: "dynamic"` (React Native Firebase requirement).
- `src/lib/network/` (offline state and the banner's text), `src/lib/monitoring/` (Sentry, with `scrub.ts` removing personal data) and `src/lib/analytics/` (PostHog EU behind consent; only the events in `events.ts`, never photo data) are described in `docs/monitoring.md`. Both services are off until their keys are set at build time; a new caught error that isn't the person's own mistake goes through `reportError`, and anything that needs a connection checks `isOffline()` first.
- `src/lib/session.tsx` holds onboarding, user and plan state (`tier`, `isPaid`). Plan access comes from `src/lib/billing/`: on web it is Firestore `entitlements/{uid}`, written only by Cloud Functions from Stripe webhooks; on iOS/Android it is the RevenueCat entitlements `pro` / `ultimate` / `max` (`index.ts`; packages named `pro`, `ultimate`, `max`; setup in `docs/android-billing.md`), which `functions/src/revenuecat.ts` also writes to `entitlements/{uid}`. Without `EXPO_PUBLIC_REVENUECAT_*_KEY` a release build sells nothing and only a development build shows a never-charged PREVIEW unlock. Plans-screen wording (charge date, store text) lives in `src/lib/billing/copy.ts`. On Android a paid person switches plan in the app (`billing.changePlan`: a Play replacement purchase, upgrade charged now, downgrade at renewal; never run against Google Play yet); on web it is the Stripe Customer Portal. Keep the visible "Preview build" / "Test mode" notes until each part is live.
- `functions/` holds Cloud Functions (Node 22, TypeScript, ESM): Stripe Checkout with Managed Payments (monthly subscriptions only), Customer Portal (also where a paid person switches plan), the webhook, and `deleteAccount`. Prices are found by lookup key (`ezmorph_pro_monthly`, `ezmorph_ultimate_monthly`, `ezmorph_max_monthly`), never by ID. Run `npm --prefix functions run build` before committing changes there. Setup and deploy steps: `docs/web-payments.md`.
- `src/lib/firebase-web.ts` is the shared Firebase web app; `EXPO_PUBLIC_FIREBASE_EMULATORS=1` points the web app at local emulators.
- `src/features/editor/` holds the Skia canvas (`EditorCanvas.tsx`) and color looks (`looks.ts`). The same canvas must render both the preview and the export. Every user edit lives in one `Doc` in `src/app/editor.tsx` behind `useHistory` (undo/redo); add new controls there, not as separate state.
- Sizes: `src/constants/sizeLibrary.ts` is the data (89 destinations in 11 categories plus Popular, `[name, width, height]`); `src/constants/presets.ts` builds `ALL_SIZES`, `searchSizes` and the categories from it. The picker is `src/features/sizes/SizePicker.tsx` and is shared by the editor, Batch and Collage. A library size is not `checked` until someone has read the platform's official help page (`docs/DECISIONS.md`).
- Filters: `src/features/editor/looks.ts` builds about 190 looks from a recipe table (families in `LOOK_CATEGORIES`, 12 one-tap `STYLE_PRESETS`), plus exposure, clarity and grain. Keep the original 15 ids in `CLASSIC_LOOKS` unchanged, because saved projects store the id.
- Batch (`src/app/batch.tsx`, `src/features/batch/`) and Collage (`src/app/collage.tsx`, `src/features/collage/`) are routes inside the signed-in `Stack.Protected` group (every plan, Free included). Both draw with the same Skia scenes as the editor, process on the device and never upload. Batch gives a ZIP on web and saves to the photo library on phones; Collage can open its result in the editor through `src/features/import/pending.ts`.
- Video (`src/app/video.tsx`, `src/features/video/`) is a route inside the signed-in group (every plan, Free included), made on the device, never uploaded. Web: `resizeVideo.web.ts` uses Mediabunny (WebCodecs, loaded on demand); MP4 only where the browser can encode H.264, else WebM. Android: `resizeVideo.ts` calls the local Expo module `modules/ezmorph-video` (Kotlin, Media3 Transformer; MP4 only; a new native module, so it needs a development build). iPhone has no video yet (`videoToolAvailable` is false and the Video buttons are hidden). Pure rules are in `videoRules.ts`. The Android module compiles but has not been run on a phone.
- `src/constants/theme.ts` holds brand tokens. Dark theme only. Use tokens, not literal colors, in new UI.

## Web

- `index.web.tsx` loads Skia's CanvasKit before rendering. `postinstall` copies `canvaskit.wasm` into `public/` (git-ignored).
- `web.output` is `single` (SPA); static rendering would run Skia code without CanvasKit. In that mode Expo Router's `+html.tsx` is not used, so `scripts/seo-pages.mjs` (run by `npm run export:web`) writes the per-page titles, manifest link, JSON-LD and focus and reduced-motion CSS into `dist/` using `src/content/seoHtml.ts`. Titles and descriptions of public pages live in `src/content/pageMeta.ts`; add a new public route there.
- Accessibility: keep touch targets at 44 px, use `Colors` tokens (a test checks contrast), and read `docs/ACCESSIBILITY.md` before adding controls.

## Commands

- `npm run web` / `npm run ios` / `npm run android` to develop
- `npm run typecheck`, `npx expo lint` and `npm test` before every commit (plus `npm --prefix functions run build` and `npm --prefix functions test` when `functions/` changes). GitHub runs the same checks on every pull request (`.github/workflows/checks.yml`).
- `npm run export:web` builds the web app into `dist/` and writes the page titles and tags (`scripts/seo-pages.mjs`)

## Identifiers

- iOS bundle ID and Android package: `com.ezmorph.app`. These can't change after the first store upload; confirm before then.
