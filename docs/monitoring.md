# Offline state, error reporting and analytics

What was added on 18 December 2026, how it works, and what the owner still has to do. The code is finished and tested; the two services stay **off** until their keys are set at build time.

## Offline state

- `src/lib/network/` knows whether the device is offline. Phones use `@react-native-community/netinfo` (the operating system says whether the internet is reachable, so nothing contacts a third party). The web uses the browser's own `online` and `offline` events (`index.web.ts`), because NetInfo's web version misses Chrome going offline.
- `src/components/OfflineBanner.tsx` shows one line at the top of every screen while offline: editing and exporting still work, sign-in, purchases and AI tools need a connection.
- Each action that needs a connection checks first and says so in plain words (`offlineMessage` in `src/lib/network/status.ts`): sign-in (every method), buying a plan, Restore purchases (plans screen and Settings), Manage subscription, Delete account, and AI Expand, background, object removal and Enlarge.
- What it cannot see: a Wi-Fi network with no internet on the web. Those requests still fail with the existing "Can't reach EZMorph" messages. On phones NetInfo also reports whether the internet is reachable, which should cover it (not tested on a phone).
- **Known gap, not fixed:** on the web, each screen's code downloads the first time it is opened. A person who loads the site, goes offline and opens a screen they haven't visited gets a blank screen (a service worker would fix it; none exists). Editing a photo already open keeps working. A paid user who opens the site cold while offline probably waits on Firestore for the entitlement and then lands on the paywall (from how the Firestore web SDK behaves; not tested). Both need their own change.

## Error reporting (Sentry)

- `src/lib/monitoring/index.ts`: `initMonitoring()` (called once in `src/app/_layout.tsx`), `reportError(error, area, details?)` and `setMonitoringUser(uid)`. Off when `EXPO_PUBLIC_SENTRY_DSN` is empty.
- The SDK loads with a dynamic import, so on the web it is its own file and the first load doesn't pay for it. The file that holds it is about 1.6 MB before compression.
- **Privacy** (`src/lib/monitoring/scrub.ts`, unit-tested): no session replay, no screenshots, no view hierarchy (they would show the photo), no tracing, `sendDefaultPii` off. Before sending, emails and phone numbers are replaced, long encoded blobs are removed, every address loses its query and fragment (an emailed sign-in link carries a one-time code there), console breadcrumbs are dropped, request bodies, cookies and headers are removed, and the user is reduced to the random Firebase account ID.
- Reported: a screen that crashes while drawing (`AppError`, the root `ErrorBoundary`, which also shows "Something went wrong" with Try again), unexpected export failures (with the stage and format), unexpected AI failures, purchase and restore failures, sign-in errors that have no specific message, project save and open failures. Not reported: a person's own mistakes (wrong code, closed pop-up), the server's own messages (allowance used up), cancels, and connection failures (`isNetworkNoise`).
- Crash-free sessions (the PRD release gate) come from Sentry release health (`enableAutoSessionTracking`).
- Cloud Functions errors go to Google Cloud Logging and Error Reporting, not Sentry.

### Where things stand (18 December 2026)

- **Sentry:** project `ezmorph` in organization `ezmorph-app` (US region) exists, and the DSN is in the owner's Sentry project settings (Client Keys). A test error from the web build arrived and, after the source-map upload, showed a readable stack trace; both test issues are resolved.
- **PostHog:** the project is on the **US cloud** (the owner's choice, 30 December 2026; `us.i.posthog.com` accepts its `phc_` key and the EU address refuses it). An earlier EU project was used for the test on 18 December. In a local web build the app sent `onboarding_done` only after "Allow".
- **Values are not in this repository.** The DSN and the `phc_` key are public by design, but they are kept out of git anyway so that nobody can send fake events to our projects. Set them as build settings: `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_POSTHOG_KEY` (and `SENTRY_AUTH_TOKEN`, which is a real secret) in the shell for the web build, and as EAS environment variables for Android.
- **Web release build and deploy:**
  ```bash
  EXPO_PUBLIC_SENTRY_DSN=... EXPO_PUBLIC_POSTHOG_KEY=... SENTRY_AUTH_TOKEN=... npm run export:web:release
  firebase deploy --only hosting
  ```
  Or run the **Web release build** workflow (GitHub, Actions tab, "Run workflow"; `.github/workflows/web-release.yml`). It needs three repository secrets, `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_POSTHOG_KEY` and `SENTRY_AUTH_TOKEN` (Settings, Secrets and variables, Actions), stops early if one is missing, uploads the source maps, checks no `.map` file is left, and keeps the site as a 7-day download named `ezmorph-web`. It does not deploy. It was run once on 18 December 2026 with the three secrets set and finished successfully (source maps uploaded, artifact produced); the artifact has not been deployed yet.
  Not done yet: the live site was built without these settings, so it has no crash reports or analytics until it is rebuilt and deployed with them.
- **A build without the keys can't be published by accident.** `firebase deploy` for the website first runs `scripts/release-check.mjs` (the `predeploy` step in `firebase.json`), which stops the deploy if `dist/` has no PostHog key or Sentry address, or still holds a source map. The workflow runs the same check, and first asks PostHog's US servers whether they know the key. To publish without them on purpose, set `EZMORPH_ALLOW_UNMEASURED=1`. The check also writes `dist/build.json`, so https://ezmorph.app/build.json shows whether the live version has both.
- Never use a PostHog `phs_` (secret) or `phx_` (personal) key in a build setting: those are not for apps.

### Owner steps for Sentry

1. Create a Sentry project (platform React Native). Copy its DSN. A DSN is not a secret, it only lets a client send events.
2. Set `EXPO_PUBLIC_SENTRY_DSN` where the apps are built: the shell that runs `npm run export:web` for the web build, and an EAS environment variable for the Android build.
3. **Readable stack traces need source maps.** Wired, but the upload needs `SENTRY_AUTH_TOKEN` (a Sentry organization token with project release and source-map permission; never commit it). The Sentry project is `ezmorph` in organization `ezmorph-app` (US region). `metro.config.js` (`getSentryExpoConfig`) stamps a Debug ID on every bundle and map, and the `@sentry/react-native/expo` plugin in `app.json` uploads the maps during native EAS builds. **Android:** save the token as an EAS environment variable for every environment your build profiles use (`eas env:set --name SENTRY_AUTH_TOKEN --value <token> --environment production --environment preview --visibility sensitive`, per Sentry's Expo guide) before the first Android build, or the upload step fails. **Web:** run `SENTRY_AUTH_TOKEN=... EXPO_PUBLIC_SENTRY_DSN=... npm run export:web:release`; it builds with source maps, uploads them to Sentry, then deletes the `.map` files from `dist/` so the source is not published to the public site. Build with plain `npm run export:web` and stacks stay minified. The bundles and Debug IDs were checked in a local export; the upload was run once from a cloud session with a real token and the maps were accepted (web only; the Android upload has not run).
4. Rebuild the Android development build: `@sentry/react-native` and `@react-native-community/netinfo` are native modules (Expo Go can't run them, as before).
5. **Alerts (done 18 December 2026, through the Sentry API; not yet seen firing).** The org uses Sentry's newer Alerts model. "New issues" was already covered by the workflow "Send a notification for high priority issues" (email to the issue owners, falling back to active members). A new monitor, **Crash-free sessions below 98%** (detector 11324026, production, 24-hour window, high priority below 98 and resolved at 98 or above), is attached to that same workflow, so it sends the same email. The release health for `ezmorph-web@1.0.0` showed 66.7% crash-free from the test errors, so it may send one email on that old data. Change the threshold or the recipients in Sentry, Alerts. **Privacy settings (done 19 December 2026, through the API):** the organization settings "Prevent storing IP addresses" and "Data scrubber" were off and are now on (read back as true). The organization's "default scrubbers" option is still off; the project's own data scrubber and default scrubbers were already on.
6. Update the Google Play data safety form. The answers, with the reasons, are in `docs/play-data-safety.md` (crash logs and diagnostics collected with a random account ID; usage statistics only with consent). The form itself still has to be entered in Play Console.

## Usage statistics (analytics)

- `src/lib/analytics/`: a small client for PostHog's public capture API (US cloud) instead of PostHog's app SDK, so nothing is captured automatically. No autocapture, no session recording, no device or advertising ID, no person profiles (`$process_person_profile: false`) and no location lookup (`$geoip_disable: true`). The ID is a random UUID kept on the device, not the account ID, and is deleted when someone says no.
- **Consent (PRD FR-18):** `ConsentPrompt` asks once, with "Allow" and "No thanks" the same size and style. Until someone chooses, and after "No thanks", nothing is sent. Settings has the same choice under Usage statistics. The prompt and the Settings row only exist when `EXPO_PUBLIC_POSTHOG_KEY` is set, so a build without the key has no prompt and makes no requests.
- Events (`src/lib/analytics/events.ts`; anything not listed is dropped before sending): `onboarding_done`, `plan_choice` (plan or free, on the last onboarding step), `sign_in` (method), `paywall_view`, `checkout_start` (plan, monthly or yearly), `pro_active` (plan, source: a paid plan turned on during this visit; plan is pro or max), `photo_open`, `export_done` (format, size preset ID, seconds since the photo opened), `export_fail` (stage), `lock_press` (what a Free account pressed: ai, upscale, filter or border), `tool_export` (batch, collage or video; format; ok), `ai_edit` (tool, ok).
- What they answer: time to first export, export completion per session that opens a photo, and the upgrade funnel (plans screen view, checkout start, plan active). Renewals, plan changes and refunds come from Stripe and the stores, not from here.
- Not measured here: anything about the photo, text typed, file names, email or phone.

### Owner steps for analytics

1. Use the PostHog project on the **US cloud** (`us.posthog.com`). Copy the project key (starts with `phc_`; it is public by design).
2. Set `EXPO_PUBLIC_POSTHOG_KEY` in the same places as the Sentry DSN. `EXPO_PUBLIC_POSTHOG_HOST` defaults to `https://us.i.posthog.com`.
3. In PostHog, turn off autocapture and session recording and set the data retention you want (the default is long).
4. Decide the launch targets for the success measures (`GAPS.md`, open questions).

## Privacy text

The Privacy Policy (`src/content/legal.ts`) now lists crash reports, usage statistics (only if allowed), Sentry and PostHog. Deploy the policy and set the keys together. Not lawyer reviewed.

## How it was checked

Unit tests: scrubbing, connection state, analytics consent and queue (`src/lib/**/*.test.ts`). In Chrome against a web export built with a fake PostHog key and a fake Sentry address: the consent prompt shows, nothing reaches PostHog before a choice, "Allow" sends `onboarding_done` with the anonymous ID, "No thanks" sends nothing; Sentry gets a session and an error event, and a thrown error containing an email address and a one-time code arrived with both removed; going offline shows the banner and the sign-in message, coming back online hides it. **Not tested:** a phone (NetInfo, native Sentry, the error boundary on a device), the Android native upload and the deployed site. A test error from the web build reached the real Sentry project and, after the source-map upload, showed a readable stack trace; the real PostHog key was accepted and the app's `onboarding_done` request went out after "Allow" (its reply was not captured; a direct test event returned 200).
