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

## Code layout

- `src/app/` routes only (Expo Router). Access rules live in `src/app/_layout.tsx` with `Stack.Protected`.
- `src/lib/auth/` is the sign-in service: `index.web.ts` uses the Firebase JS SDK (project `ezmorph-a56a4`); `index.ts` (iOS/Android) uses React Native Firebase v27 (modular API) with `GoogleService-Info.plist` and `google-services.json` at the repo root. Email is a link on web and email + password on phones. Apple sign-in: iOS only for now (web needs an Apple Services ID).
- Native modules mean Expo Go can't run the app: use a development build (`eas build --profile development`, profiles in `eas.json`). iOS must keep `useFrameworks: "dynamic"` (React Native Firebase requirement).
- `src/lib/session.tsx` holds onboarding, user and Pro state. Pro access is a PREVIEW STUB until RevenueCat is connected; keep the visible "Preview build" notes until each part is real.
- `src/features/editor/` holds the Skia canvas (`EditorCanvas.tsx`) and color looks (`looks.ts`). The same canvas must render both the preview and the export.
- `src/constants/theme.ts` holds brand tokens. Dark theme only. Use tokens, not literal colors, in new UI.

## Web

- `index.web.tsx` loads Skia's CanvasKit before rendering. `postinstall` copies `canvaskit.wasm` into `public/` (git-ignored).
- `web.output` is `single` (SPA); static rendering would run Skia code without CanvasKit.

## Commands

- `npm run web` / `npm run ios` / `npm run android` to develop
- `npm run typecheck` and `npx expo lint` before every commit
- `npm run export:web` builds the web app into `dist/`

## Identifiers

- iOS bundle ID and Android package: `com.ezmorph.app`. These can't change after the first store upload; confirm before then.
