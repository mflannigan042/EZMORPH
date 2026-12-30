# Architecture

## Stack

- Expo SDK 58, React Native, Expo Router, TypeScript
- Skia for the editor canvas (CanvasKit on web)
- Firebase Auth, Firestore, Cloud Functions (Node 22, `us-central1`), Hosting
- Stripe Checkout with Managed Payments on web
- Gemini image models for the AI tools

## Code map

| Path | Holds |
| --- | --- |
| `src/app/` | Screens. Access rules are in `_layout.tsx` |
| `src/features/editor/` | Canvas, looks, layers, fonts, undo/redo, saving images |
| `src/features/projects/` | Saved projects (IndexedDB on web, files on phones) |
| `src/features/ai/` | App side of the AI tools. `chromaKey.ts` (pure) and `cutout.ts` turn a subject on green into a transparent PNG |
| `src/features/sizes/` | `SizePicker` (search, categories, destinations), custom size, file-size search |
| `src/features/batch/` | Batch rules, ZIP writer (pure, tested), photo picking and saving (`.web.ts` variants) |
| `src/features/video/` | Video rules (sizes, bitrate, trim; pure, tested), `resizeVideo.web.ts` (Mediabunny, lazy-loaded), `resizeVideo.ts` (Android, talks to the native module; unavailable on iPhone), `VideoPlayer.web.tsx` preview (none on phones) |
| `modules/ezmorph-video/` | Android-only Expo module (Kotlin, Media3 Transformer): `probe`, `transform` (resize, trim, bitrate, mute, progress, cancel) and `saveToMovies`. Autolinked, so it needs a development build |
| `src/features/collage/` | Collage layouts and placement maths (pure, tested) and `CollageScene` |
| `src/lib/auth/` | Sign-in. `index.web.ts` is the Firebase JS SDK, `index.ts` is React Native Firebase |
| `src/lib/billing/` | Plan access. `index.web.ts` is Stripe, `index.ts` is RevenueCat (Google Play on Android), `copy.ts` is the plans-screen wording |
| `src/lib/session.tsx` | Onboarding, user and plan state (`tier`, `isPaid`) |
| `src/constants/plans.ts` | The four plans: names, prices, AI allowance and edits at once (the server twin is `functions/src/plans.ts`) |
| `src/lib/network/` | Offline state. `index.ts` uses NetInfo, `index.web.ts` the browser events |
| `src/lib/monitoring/` | Sentry error reporting and the scrubbing of reports |
| `src/lib/analytics/` | Usage statistics (PostHog US) behind consent |
| `src/constants/`, `src/content/` | Theme, size presets (`sizeLibrary.ts` is the data, `presets.ts` the search and grouping), legal text |
| `functions/src/` | Checkout, portal, webhook, account deletion, AI edits |

Files ending in `.web.ts` replace their neighbor in the web build.

## Data

| Where | What | Who can touch it |
| --- | --- | --- |
| Firestore `entitlements/{uid}` | `pro` (true with any paid plan), `plan` (`pro` or `max`), `period` (`monthly` or `yearly`), `status`, renewal and end dates. Free accounts have no document | User reads own; functions write |
| Firestore `billing/{uid}` | Stripe customer ID | Functions only |
| Firestore `aiUsage/{uid}` | Month, number of AI edits used, and `running` (start times of edits in flight, for the at-once limit) | Functions only |
| The device | Projects and original photos | The app; never uploaded by editing |

All other Firestore paths are closed by `firestore.rules`.

## How things flow

Sign-in: Firebase Auth gives a user, then the app subscribes to that user's entitlement. The splash screen stays up until both are known.

Buying on web: plans screen (`/paywall`), `createCheckoutSession`, Stripe Checkout, `stripeWebhook`, `entitlements/{uid}`, app unlocks. Setup steps are in [web-payments.md](web-payments.md).

The webhook rebuilds the entitlement from Stripe's current state, so replayed or out-of-order events are harmless.

AI edit: the app sends the photo to `aiEdit`. The function checks `pro`, takes one edit from the month's allowance in a transaction, calls Gemini, and returns the picture. If the call fails, the edit is given back.

Editing: every user change lives in one `Doc` in `src/app/editor.tsx` behind `useHistory`. The same canvas draws the preview and the export.

Deleting an account: cancel web subscriptions, delete the three Firestore records, delete the Auth user.
