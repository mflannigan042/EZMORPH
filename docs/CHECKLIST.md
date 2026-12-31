# Checklists

## Before every commit

- [ ] `npm run typecheck`
- [ ] `npx expo lint`
- [ ] `npm test`
- [ ] When `functions/` changed: `npm --prefix functions run build` and `npm --prefix functions test`
- [ ] No secrets or personal data in the diff (this repository is public)

## Before release 1

### Product
- [ ] Onboarding, sign-in and editor work in that order on web and Android; a new account lands on Free
- [ ] A Free account can use every editing tool, Batch, Collage and (web) Video, but the AI tab shows only "See paid plans", and calling `aiEdit` or `upscaleImage` directly answers permission-denied
- [ ] Pro and Max, monthly and yearly, each buy, unlock, cancel (back to Free), switch plan (web: Customer Portal) and refund correctly
- [ ] AI allowances stop at 75 and 200 a month, a failed edit is given back, and a 3rd / 9th simultaneous edit is refused on Pro / Max with nothing charged
- [ ] Export sizes match the presets exactly
- [ ] Batch: 20 photos on a phone are saved to the library at the exact size; on web the ZIP opens
- [ ] Collage: every layout draws on a phone, and Edit further opens the result in the editor
- [ ] Video (web): MP4 and WebM results play in Safari and Firefox as well as Chrome
- [ ] Video (Android): on a real phone the Video button shows; pick a video, trim, make it at a destination size with each fit, a 10 MB limit, no sound; Stop works; Save video puts it in Movies/EZMorph and Share opens the sheet; the result plays in the Gallery at the right size and with sound. Try a portrait phone video (rotation) and one over a minute. The Video button is hidden on iPhone
- [ ] AI background removal: transparent result exports as PNG and WebP, and a JPG export fills white
- [ ] Account deletion removes the account and cancels the web subscription
- [ ] No "Preview build" or "Test mode" note on anything that is live

### Screens
- [ ] Loading, empty and error states on every screen
- [ ] Phone, tablet and desktop widths
- [ ] Contrast, keyboard access, screen reader labels, reduced motion
- [ ] No console errors

### Legal and trust
- [ ] Terms, Privacy, Support and Delete account open signed out
- [ ] Privacy text matches what the app does
- [ ] Sticker art, fonts and marketing images are original or licensed

### Ship
- [ ] Firestore rules deployed
- [ ] Everything under "Real sales stay off until this is done" in `docs/plan-emails.md`
- [ ] Stripe live keys, prices and webhook set
- [ ] Play products, RevenueCat entitlement `pro`, offering, keys and webhook set (`docs/android-billing.md`), and a test purchase, cancel and restore done on a phone
- [ ] `ezmorph.app` serves over HTTPS
- [ ] Error reporting or a way to see function logs after launch. Built (Sentry, `docs/monitoring.md`); open until the DSN is set in the real builds and the Android source maps are uploaded. Alerts exist (new high-priority issues, and crash-free sessions below 98%, created 18 December, not yet seen firing)
- [ ] Google Play data safety form and listing complete. The form's answers are written (`docs/play-data-safety.md`) but not entered; the listing is not started

## Code cleanup log

| Date | Scope | Checkpoint | What changed | Result |
| --- | --- | --- | --- | --- |
| 18 December 2026 | Diff against `main` (custom size, fit, border styles) | After each feature, run by hand with the `code-cleanup` checklist (`deslop` not installed) | Removed unused edge normals in `frames.ts` and a duplicate fit type | Type check, lint and 60 tests pass |
| 18 December 2026 | Diff against `main` (export test, copy button) | After each feature, by hand with the `code-cleanup` checklist (`deslop` not installed) | Nothing to remove; the phone stub mirrors the existing unused-argument style in `saveImage.ts` | Type check, lint and 66 tests pass |
| 18 December 2026 | Diff against `main` (photo import, FR-1) | After each feature, run by hand with the `code-cleanup` checklist (`deslop` not installed) | Nothing to remove; lint's ref-during-render rule made three ref updates move into effects | Type check, lint and 44 tests pass |
| 18 December 2026 | Diff against `main` (reset, recent exports) | After each feature, run by hand with the `code-cleanup` checklist (`deslop` not installed) | Nothing to remove | Type check, lint and 72 tests pass |
| 18 December 2026 | Diff against `main` (stretch, transparent, size picker, export) | After each feature, run by hand with the `code-cleanup` checklist (`deslop` not installed) | Removed the unused `searchQuality` import from the editor after the async search replaced it | Type check, lint, 97 tests and the functions build and 30 tests pass |
| 19 December 2026 | Diff against `main` (size and format comparison) | By hand with the `code-cleanup` checklist (`deslop` not installed) | Fixed five wrong `source` hosts; used the unused `FMT_TWITCH` constant | Type check, lint and 210 tests pass |
| 19 December 2026 | Diff against `main` at the end of Phase 0 (layout mode, tokens, base components; 47 files) | End of phase, by hand with the `code-cleanup` checklist (`deslop` not installed) | Removed duplicate 960 and 1180 px breakpoints in `layoutMode.ts` | Type check, lint and 116 tests pass |
| 19 December 2026 | Diff against `main` after the audit fixes (99 files), plus an export scan | Before the pull request, by hand with the `code-cleanup` checklist (`deslop` not installed) | Removed `export` from `WorkspaceProps` and `EncodeInfo`; the fix agents un-exported `CANCELLED`, `REFERENCE_WIDTH` and `Cell` and renamed `disposeNow` to `discard`. Left for a person: `makeZip` and `crc32` in `zip.ts` are used only by tests (a reference to check `makeZipParts` against) | Type check, lint and 217 tests pass |
