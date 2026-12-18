# Handover

Where the last session stopped. Update it after each change.

Last updated: 17 December 2026.

## Latest

- `docs/PRD.md` is the main PRD from now on (the decision record: goals, plans, flow, build status, requirements). A copy of the teardown PRD had overwritten it and another sat in the repo root; the decision record is restored, the root copy is removed, and `docs/teardown/PRD.md` stays as research only.
- The AI tools pull request (15) is merged into `main`. They still have not run against a real Gemini key.
- `docs/teardown/PRD.md` now uses EZMorph's real plans (Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150) and entitlement `pro`. It also holds the release goals, non-goals, access and billing requirements (AB-1 to AB-8), build status and open questions from the product requirements.
- Added `docs/teardown/` (PRD, notes, manifest, appendix) from the Instasize teardown. It opens with a table of where it differs from EZMorph's real rules. PR #17 (40 more sizes, under-N-KB export) is merged.
- Branch `feat/exact-sizes-and-kb` (from the Instasize teardown in `C:\Boss-Claude\Projects\Framewell`): the size picker now has 12 tabs and 56 sizes (16 original + 40 new for platforms, marketplaces, print and screens, in `src/constants/presets.ts`), and Export can aim for a file size ("Under 100 KB / 200 KB / 500 KB / 1 MB") by lowering JPG quality in steps of 8 down to 40, and says plainly when it cannot get under the limit (`src/features/sizes/targetSize.ts`). Tests added. Type check, lint and 29 tests pass. Not yet driven in a browser or on a phone because the editor is behind sign-in and the paywall.
- None of the 40 new sizes is marked `checked`. Compare each with its platform help page and add the date before calling it official.
- Model decision (17 Dec): keep EZMORPH's paywall-first flow. Framewell's "free core, no account" idea was not adopted. The Instasize reviews hate exactly this, so revisit after launch data.
- Added the planning docs in `docs/` and moved the brand board to `docs/brand/`.
- `main` passes type check, lint and 29 tests (checked 17 December).

## Next

The first unticked item in [ROADMAP.md](ROADMAP.md): drive the new size picker and under-N-KB export in a browser. After that the next code-only step is replacing the Android billing stub with RevenueCat; everything else up to that point needs the owner's accounts or keys.

## Things that trip you up

- Expo Go can't run the app. Use a development build.
- The Android billing service is a stub that unlocks Pro without charging. It must not ship.
