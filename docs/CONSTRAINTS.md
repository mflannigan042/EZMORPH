# Constraints

## Never

- Commit secrets, `.env` files, temporary sign-in or Pro overrides, or personal data. This repository is public.
- Change `com.ezmorph.app` after the first store upload. Confirm it before then.
- Add a guest mode (use without signing in). A Free plan exists, but it needs a sign-in.
- Advertise a plan feature that isn't built (for example AI video models or AI chat editing), or let a Free account reach the AI functions.
- Put a public route (`/terms`, `/privacy`, `/support`, `/delete-account`) behind `Stack.Protected`.
- Let the app write `entitlements`, `billing` or `aiUsage`.
- Remove the iOS code. It waits for release 2.
- Create or edit `ios/` or `android/` by hand. They are generated.
- Copy another app's names, screens, text or art.
- Use purple, violet or indigo.

## Keep true

- The Privacy Policy promises that ordinary editing stays on the device, AI photos are not stored by us (Google keeps them briefly for misuse checks), there are no ad trackers and no data is sold. A feature that changes any of that must update `src/content/legal.ts` and `LEGAL_UPDATED` in `src/constants/legal.ts`.
- New UI uses the tokens in `src/constants/theme.ts`.
- iOS keeps `useFrameworks: "dynamic"`.
