# App Check: only the real app may use the AI

App Check gives each AI request a proof that it comes from the real EZMorph app, and the server checks it. Without it, someone with an account could write their own program that calls our AI functions and spends our Google money.

It covers `aiEdit` and `upscaleImage`, the two functions that cost money on every call. Deleting an account, reporting an AI result and paying stay open to everyone: a browser that blocks Google's script must not stop those.

| | Proof | State |
| --- | --- | --- |
| Website | reCAPTCHA Enterprise, invisible, loaded only when someone starts an AI edit | Built, with the site key in place (30 December 2026). Needs a deploy (steps 3 to 6) |
| Android | Play Integrity | Not built. It has to be linked in Google Play Console, so it belongs to the Play Store step |
| iPhone | App Attest | Release 2 |

The server setting `APP_CHECK` in `functions/.env` decides what happens to a request without proof:

- `log` (now): it is let through and written to the function's log as "AI request without App Check proof".
- `enforce`: it is refused before anything is charged. Accounts in `AI_TEST_USERS` still pass, so the test APK and localhost keep working for them.

## Turning it on for the website (owner)

1. **Make the key** (done 30 December 2026). Open https://console.cloud.google.com/security/recaptcha?project=ezmorph-a56a4 (turn the API on if asked) and create a key: type **Web**, domains `ezmorph.app` and `ezmorph-a56a4.web.app`, checkbox challenge **off**. Don't add `localhost`. Copy the key ID; it is public, not a secret.
2. **Register it** (done 30 December 2026). Firebase console, Security, App Check, Apps: choose the web app, Fraud Defense (the new name for reCAPTCHA Enterprise), paste the key ID, Save.
   Do **not** press Enforce for Firestore or Authentication on that page: sign-in and plans don't send the proof and would stop working.
3. **Put it in the app.** `SITE_KEY` in `src/lib/appCheck.web.ts` is set. Build and deploy the website.
4. **Deploy the server** from Cloud Shell, inside the `EZMORPH` folder after `git pull`:
   `npx firebase-tools deploy --only functions:aiEdit,functions:upscaleImage --project ezmorph-a56a4`
5. **Watch.** Do one AI edit on ezmorph.app with an account that is not in `AI_TEST_USERS`, or look for "Callable request verification passed" with `app: VALID` in the function's log. For a few days, check how often "AI request without App Check proof" appears.
6. **Enforce.** Change `APP_CHECK` to `enforce` in `functions/.env` and repeat step 4. To undo, set it back to `log` and deploy again.

reCAPTCHA has a free monthly quota and is billed after that; a proof lasts an hour, so one person rarely needs more than a few.

## Before Android is public

With `enforce` on, everyone on Android except the approved test accounts is refused AI. So before the first public Play release: add `@react-native-firebase/app-check` (same version as the other React Native Firebase packages), return its Play Integrity token from `src/lib/appCheck.ts`, link the Cloud project in Play Console (App integrity), and register the Android app in Firebase App Check with the SHA-256 of Google's signing key. If that isn't ready, set `APP_CHECK` back to `log` first.
