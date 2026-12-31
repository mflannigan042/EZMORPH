# Secrets and settings

Names and purposes only. Never put a real value in this file.

## Cloud Function secrets (Firebase secret manager)

| Name | For | Where to get it |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Stripe API calls | Stripe Dashboard, Developers, API keys |
| `STRIPE_WEBHOOK_SECRET` | Checking webhook signatures | Stripe Dashboard, the webhook endpoint |
| `REVENUECAT_API_KEY` | Reading a customer's Google Play purchases (REST API v1 secret key) | RevenueCat, Project settings, API keys |
| `REVENUECAT_WEBHOOK_AUTH` | Checking the RevenueCat webhook is really RevenueCat | A long random string you choose; paste the same value into the webhook's Authorization header in RevenueCat |
| `RESEND_API_KEY` | Sending plan emails (`docs/plan-emails.md`). `none` turns them off | Resend, API Keys (sending access, `ezmorph.app` only) |

## Deploy settings (not secret)

| Name | For |
| --- | --- |
| `WEB_ORIGINS` | Web addresses Checkout may send people back to |
| `AI_MODEL` | Image model for AI edits |
| `STRIPE_TERMS_BOX` | `on` adds Stripe's own Terms checkbox to Checkout (`docs/plan-emails.md`) |
| `APP_CHECK` | `log` or `enforce`: what happens to an AI request without proof that it comes from the real app (`docs/app-check.md`) |

## Build settings (public, set where the apps are built)

Both are off when empty. A Sentry DSN and a PostHog project key are not secrets. Setup: `docs/monitoring.md`.

| Name | For |
| --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | Crash and error reports (Sentry) |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | Google Play purchases through RevenueCat (public SDK key, `goog_…`). A release build without it sells nothing |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY` | Release 2: App Store purchases (public SDK key, `appl_…`) |
| `EXPO_PUBLIC_POSTHOG_KEY` | Usage statistics (PostHog US), behind the consent prompt |
| `EXPO_PUBLIC_POSTHOG_HOST` | Optional. Defaults to `https://us.i.posthog.com` |
| `SENTRY_AUTH_TOKEN` | Secret, for uploading source maps (`npm run export:web:release`, and an EAS variable for Android builds). Never commit it |

## Local only

| Name | For |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_EMULATORS` | `1` points the web app at local emulators |
| `functions/.secret.local` | Test secrets for the emulator, ignored by git |

`google-services.json` and `GoogleService-Info.plist` are committed on purpose. They identify the Firebase app and hold no server secret; access is controlled by Firebase Auth and Firestore rules.
