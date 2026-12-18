# Handover

Where the last session stopped. Update it after each change.

Last updated: 17 December 2026.

## Latest

- `docs/teardown/PRD.md` now uses EZMorph's real plans (Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150) and entitlement `pro`. It also holds the release goals, non-goals, access and billing requirements (AB-1 to AB-8), build status and open questions from the product requirements.
- Added `docs/teardown/` (PRD, notes, manifest, appendix) from the Instasize teardown. It opens with a table of where it differs from EZMorph's real rules. PR #17 (40 more sizes, under-N-KB export) is merged.
- Branch `feat/exact-sizes-and-kb` (from the Instasize teardown in `C:\Boss-Claude\Projects\Framewell`): the size picker now has 12 tabs and 56 sizes (16 original + 40 new for platforms, marketplaces, print and screens, in `src/constants/presets.ts`), and Export can aim for a file size ("Under 100 KB / 200 KB / 500 KB / 1 MB") by lowering JPG quality in steps of 8 down to 40, and says plainly when it cannot get under the limit (`src/features/sizes/targetSize.ts`). Tests added. Type check, lint and 29 tests pass. Not yet driven in a browser or on a phone because the editor is behind sign-in and the paywall.
- None of the 40 new sizes is marked `checked`. Compare each with its platform help page and add the date before calling it official.
- Model decision (17 Dec): keep EZMORPH's paywall-first flow. Framewell's "free core, no account" idea was not adopted. The Instasize reviews hate exactly this, so revisit after launch data.
- Added the planning docs in `docs/` and moved the brand board to `docs/brand/`.
- Merged `main` into the AI tools branch.
- The AI tools (draft pull request 15) are not in `main` yet. They have not run against a real Gemini key.

## Next

The first unticked item in [ROADMAP.md](ROADMAP.md).

## Things that trip you up

- Expo Go can't run the app. Use a development build.
- The Android billing service is a stub that unlocks Pro without charging. It must not ship.
