# Secrets and settings

Names and purposes only. Never put a real value in this file.

## Cloud Function secrets (Firebase secret manager)

| Name | For | Where to get it |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Stripe API calls | Stripe Dashboard, Developers, API keys |
| `STRIPE_WEBHOOK_SECRET` | Checking webhook signatures | Stripe Dashboard, the webhook endpoint |
| `GEMINI_API_KEY` | AI edits | aistudio.google.com/apikey, on a project with billing |

## Deploy settings (not secret)

| Name | For |
| --- | --- |
| `WEB_ORIGINS` | Web addresses Checkout may send people back to |
| `AI_MODEL` | Image model for AI edits |

## Build settings (public, set where the apps are built)

Both are off when empty. A Sentry DSN and a PostHog project key are not secrets. Setup: `docs/monitoring.md`.

| Name | For |
| --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | Crash and error reports (Sentry) |
| `EXPO_PUBLIC_POSTHOG_KEY` | Usage statistics (PostHog EU), behind the consent prompt |
| `EXPO_PUBLIC_POSTHOG_HOST` | Optional. Defaults to `https://eu.i.posthog.com` |
| `SENTRY_AUTH_TOKEN` | Secret, for uploading source maps (`npm run export:web:release`, and an EAS variable for Android builds). Never commit it |

## Local only

| Name | For |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_EMULATORS` | `1` points the web app at local emulators |
| `functions/.secret.local` | Test secrets for the emulator, ignored by git |

`google-services.json` and `GoogleService-Info.plist` are committed on purpose. They identify the Firebase app and hold no server secret; access is controlled by Firebase Auth and Firestore rules.
