# Google Play data safety form

Answers for the **Data safety** form in Play Console (App content). Written on 18 December 2026 from the code and the Privacy Policy (`src/content/legal.ts`). **The form has not been entered or submitted**: only the account owner can do that in Play Console, and nothing here has been checked against a real Play review.

The form is a public promise and must match the Privacy Policy. If a feature or a vendor changes, change this page, `legal.ts` and the form together (and `LEGAL_UPDATED` in `src/constants/legal.ts`).

## How Google counts things

- **Collected** means the data leaves the device. Ordinary editing never does (photos stay on the device), so photos are declared only for the AI tools.
- **Shared** means handed to a third party for its own use. Service providers that process data for us (Firebase and Google Cloud, Sentry, PostHog, RevenueCat, Gemini and Vertex AI) are **not** "sharing", so every row below says Not shared. If a vendor is ever allowed to use the data for its own purposes (for example, Google training on photos), that row becomes Shared.
- **Required** means the person cannot use the app without it. **Optional** means they can choose.

## Section 1: Data collection and security

| Question | Answer |
| --- | --- |
| Does the app collect or share required data types? | Yes |
| Is all data encrypted in transit? | Yes (HTTPS to Firebase, Cloud Functions, Sentry, PostHog, RevenueCat and Google) |
| Account creation methods | OAuth (Google), username and password (email and password), and Other (phone number with an SMS code) |
| Account deletion URL | `https://ezmorph.app/delete-account` |
| Can people ask for data to be deleted without deleting the account? | No. Deleting the account deletes the records (within 30 days, per the Privacy Policy). |
| Independent security review | No |
| Committed to the Play Families Policy | No. The app is for people aged 18 and older (Terms, Privacy Policy, sign-up box). Set the target audience to 18 and over and do not tick the children's box. |

## Section 2: Data types

Everything not listed here is **not collected**: Health and fitness, Messages (emails, SMS, other in-app messages), Audio, Contacts, Calendar, Web browsing, Files and docs, Precise location, Device advertising ID, Videos.

| Data type | Collected | Shared | Optional? | Purposes | Why |
| --- | --- | --- | --- | --- | --- |
| Personal info: **Name** | Yes | No | Optional | App functionality, Account management | Display name that Google sign-in returns. Not asked for with email or phone sign-in. |
| Personal info: **Email address** | Yes | No | Optional | App functionality, Account management | Google and email sign-in. Phone sign-in has none. |
| Personal info: **Phone number** | Yes | No | Optional | App functionality, Account management | Only when the person signs in by phone. |
| Personal info: **User IDs** | Yes | No | Required | App functionality, Account management, Analytics | Firebase uid. It is also the RevenueCat customer ID and the random account ID on crash reports. |
| Financial info: **Purchase history** | Yes | No | Optional | App functionality, Analytics | Plan (Pro or Max, monthly or yearly), status and renewal dates in Firestore `entitlements/{uid}`, and RevenueCat's purchase records. Optional since 19 December 2026: a Free account can use the app without buying anything. Card details never reach the app; Google Play handles payment. Do not declare "User payment info". |
| Photos and videos: **Photos** | Yes | No | Optional | App functionality | Only a photo the person sends to an AI tool (AI Expand, background removal, background swap, object removal, Enlarge). Answer **No** to "processed ephemerally" (see judgment calls). |
| App activity: **App interactions** | Yes | No | Optional | Analytics | PostHog, only after the person taps Allow. Twelve events, never photo data. |
| App activity: **Other user-generated content** | Yes | No | Optional | App functionality | The note on an AI result report (`aiReports`: tool, reason, note, account ID; never the photo). |
| App activity: **Other actions** | Yes | No | Required | App functionality | The monthly AI edit count (`aiUsage/{uid}`). |
| App info and performance: **Crash logs** | Yes | No | Required | App functionality, Analytics | Sentry: error details, app version, device type, random account ID. |
| App info and performance: **Diagnostics** | Yes | No | Required | App functionality, Analytics | Sentry release health (sessions and crash-free rate). |
| Device or other IDs | Yes | No | Required | App functionality, Analytics, Fraud prevention, security and compliance | The random UUID PostHog uses (consented, not linked to the account) and the identifiers Firebase and Play Integrity use to prevent abuse in sign-in. |
| Location: **Approximate location** | Yes | No | Required | App functionality, Analytics | Country-level, worked out from the IP address by RevenueCat, Sentry and Firebase. The app never reads GPS or the network location. |

Required vs Optional is the one place where the form offers a choice that Google does not check against the code. Rule used here: it is Optional only if the person can avoid it by using another feature or sign-in method. Name, email and phone depend on the sign-in method; crash reports and the AI count cannot be switched off. The purchase record became Optional when the Free plan was added (19 December 2026), because a person can use the app without buying.

## Judgment calls

1. **Photos and "ephemeral".** Our server holds a photo only for the length of the request, but Google's Gemini and Vertex AI keep it for a limited time to check for misuse (the Privacy Policy says so). Google's test for ephemeral is "kept no longer than needed to serve the request in real time", so the safe answer is No. The Privacy Policy and the form then say the same thing.
2. **Google as service provider, not "sharing".** This holds only while the Gemini key's Google Cloud project has Cloud Billing on, which is when Google does not use the photos to improve its products. That is already a launch condition in `CLAUDE.md`. If billing were turned off, change Photos to Shared.
3. **Approximate location.** The app does not look up a location. Declaring it anyway is the cautious reading of Google's rule that data derived from an IP address counts, and it matches RevenueCat's own published guidance. Dropping it later is easy; being caught without it is not.
4. **Required vs Optional on the identity rows** (see above) is a reading, not a test. Either answer is accepted by Play as long as it is true to how the app behaves.

## Where each answer comes from

| Data | Code or service | Privacy Policy line |
| --- | --- | --- |
| Name, email, phone, user ID | `src/lib/auth/` (Firebase Auth, Google Sign-In) | "account details" |
| Purchase history | `src/lib/billing/`, `functions/src/revenuecat.ts`, Firestore `entitlements/{uid}` | "purchase details" |
| AI count | Firestore `aiUsage/{uid}` (`functions/src/ai.ts`) | "AI edit usage count" |
| AI reports | `functions/src/report.ts`, Firestore `aiReports` | "AI result reports" |
| Photos | `functions/src/ai.ts`, `functions/src/upscale.ts` | "photos sent for AI edits" |
| Crash and diagnostics | `src/lib/monitoring/` (Sentry, `scrub.ts`) | "crash and error reports" |
| Usage statistics | `src/lib/analytics/` (PostHog US, consent) | "usage statistics only with your consent" |
| IP address | Firebase, Sentry, PostHog, RevenueCat | "technical information such as IP address" |

## Owner steps

1. Open Play Console, App content, Data safety, and enter the tables above.
2. **Check the merged manifest after the first Android build.** The app shows no ads and uses no advertising ID, so the `com.google.android.gms.permission.AD_ID` permission is not needed. A library can still add it. If it shows up, either remove it (`app.json`, `android.blockedPermissions`) or answer the Advertising ID question in the App content declarations.
3. Answer the separate **Ads** declaration with "No, my app does not contain ads", and the **Advertising ID** declaration with No (unless step 2 found the permission and you kept it).
4. Sentry's **Prevent storing IP addresses** and **Data scrubber** organization settings were off; they were turned on on 19 December 2026 (read back as on). Keep them on.
5. In PostHog, turn off IP capture and autocapture if they are on (`docs/monitoring.md`).
6. Account deletion now deletes the RevenueCat customer too (`deleteAccount` in `functions/src/index.ts`), so the "deleted within 30 days" answer holds for RevenueCat's copy. It has not been run against RevenueCat yet and needs the functions deployed with the `REVENUECAT_API_KEY` secret set. Google Play and Stripe keep their own transaction records, as the Privacy Policy says.
7. Re-check this page against `legal.ts` after any change to the Privacy Policy, SDKs or sign-in methods, and before every release that changes them.

## Not covered here

The store listing (icon, feature graphic, screenshots, descriptions), the content rating questionnaire and the target-audience form are separate steps (`docs/GAPS.md`, "Play listing").
