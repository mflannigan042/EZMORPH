# Building the app for Google Play

Google Play takes a signed app bundle (`.aab`), not the APK used for testing. `.github/workflows/android-release.yml` builds it and never uploads it anywhere. It has not been run yet, because it needs the signing key below.

## The signing key (owner, once)

The key proves updates come from you. Make it on your own computer, keep a backup somewhere safe, and never put it in this repository or in a chat. With Play App Signing (the default) Google can reset a lost upload key, but that takes days.

1. Make the key (needs Java, which includes `keytool`):
   `keytool -genkeypair -v -keystore ezmorph-upload.jks -alias ezmorph -keyalg RSA -keysize 2048 -validity 10000`
2. In GitHub, Settings, Secrets and variables, Actions, add:
   - `ANDROID_KEYSTORE`: the file as base64 text
   - `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_PASSWORD`: the passwords you chose
   - `ANDROID_KEY_ALIAS`: `ezmorph`
   - `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`: once RevenueCat is set up (`docs/android-billing.md`). Without it the build can't sell plans.

Note: the test APK workflow signs with `ANDROID_KEYSTORE` too once it is set. A phone with the old test build must uninstall it first, and Google sign-in needs the new fingerprint (next section).

## After the first upload

Google signs the app that people download with its own key. Copy the SHA-1 and SHA-256 of **both** keys (Play Console, App integrity) into Firebase, Project settings, the Android app, or Google sign-in and email links fail in the store version.

## Each release

1. Raise `version` in `app.json` (the version code goes up by itself).
2. Actions, "Android release (Google Play)", Run workflow, then download `ezmorph-google-play`.
3. Read the permissions it prints. `com.google.android.gms.permission.AD_ID` should not be there (`docs/play-data-safety.md`).
4. Upload the `.aab` to a testing track first.
