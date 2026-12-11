# EZMorph

Photo resize and editing app for iPhone, Android and web, built from one Expo codebase.
Slogan: "Easy Editing. Extraordinary Results." Read AGENTS.md for Expo rules (SDK 58).

## Product rules (from the PRD)

- No free tier and no guest mode on any platform, including web. Flow: onboarding -> sign-in -> paywall -> editor.
- Plans: Monthly $9.99 with a 3-day free trial, Yearly $80, Lifetime $150 (offered everywhere). One RevenueCat entitlement: `pro`. Check the entitlement, never product IDs.
- Sign-in: Apple, Google, email, phone (Firebase Auth). Sign in with Apple is required on iOS because Google is offered.
- AI tools (AI Expand, background swap, object removal) ship at launch via Gemini image models called from Cloud Functions. Monthly allowance: 60 AI edits (30 on Lifetime, 5 during the trial), counted server-side.
- Launch market: US only, English.
- Everything is original: never copy Instasize names, screens, copy or assets.
- The Privacy Policy promises: ordinary editing stays on the device; photos sent for AI edits are used only for that edit and never stored after the result returns; no ad trackers; no selling data. Keep new features consistent with `src/content/legal.ts` (or update it and `LEGAL_UPDATED` in `src/constants/legal.ts`).
- Public routes (`/terms`, `/privacy`, `/support`, `/delete-account`) sit outside the `Stack.Protected` guards and must stay reachable signed out.

## Code layout

- `src/app/` routes only (Expo Router). Access rules live in `src/app/_layout.tsx` with `Stack.Protected`.
- `src/lib/auth/` is the sign-in service: `index.web.ts` uses the Firebase JS SDK (project `ezmorph-a56a4`); `index.ts` (iOS/Android) uses React Native Firebase v27 (modular API) with `GoogleService-Info.plist` and `google-services.json` at the repo root. Email is a link on web and email + password on phones. Apple sign-in: iOS only for now (web needs an Apple Services ID).
- Native modules mean Expo Go can't run the app: use a development build (`eas build --profile development`, profiles in `eas.json`). iOS must keep `useFrameworks: "dynamic"` (React Native Firebase requirement).
- `src/lib/session.tsx` holds onboarding, user and Pro state. Pro access comes from `src/lib/billing/`: on web it is Firestore `entitlements/{uid}`, written only by Cloud Functions from Stripe webhooks; on iOS/Android it is a PREVIEW STUB until RevenueCat. Keep the visible "Preview build" / "Test mode" notes until each part is live.
- `functions/` holds Cloud Functions (Node 22, TypeScript, ESM): Stripe Checkout with Managed Payments, Customer Portal, the webhook, and `deleteAccount`. Prices are found by lookup key (`ezmorph_monthly`, `ezmorph_yearly`, `ezmorph_lifetime`), never by ID. Run `npm --prefix functions run build` before committing changes there. Setup and deploy steps: `docs/web-payments.md`.
- `src/lib/firebase-web.ts` is the shared Firebase web app; `EXPO_PUBLIC_FIREBASE_EMULATORS=1` points the web app at local emulators.
- `src/features/editor/` holds the Skia canvas (`EditorCanvas.tsx`) and color looks (`looks.ts`). The same canvas must render both the preview and the export. Every user edit lives in one `Doc` in `src/app/editor.tsx` behind `useHistory` (undo/redo); add new controls there, not as separate state.
- `src/constants/theme.ts` holds brand tokens. Dark theme only. Use tokens, not literal colors, in new UI.

## Web

- `index.web.tsx` loads Skia's CanvasKit before rendering. `postinstall` copies `canvaskit.wasm` into `public/` (git-ignored).
- `web.output` is `single` (SPA); static rendering would run Skia code without CanvasKit.

## Commands

- `npm run web` / `npm run ios` / `npm run android` to develop
- `npm run typecheck`, `npx expo lint` and `npm test` before every commit (plus `npm --prefix functions run build` and `npm --prefix functions test` when `functions/` changes). GitHub runs the same checks on every pull request (`.github/workflows/checks.yml`).
- `npm run export:web` builds the web app into `dist/`

## Identifiers

- iOS bundle ID and Android package: `com.ezmorph.app`. These can't change after the first store upload; confirm before then.
