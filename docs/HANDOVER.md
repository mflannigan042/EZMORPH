# Handover

Where the last session stopped. Update it after each change.

Last updated: 17 December 2026.

## Latest

- Web app deployed to Firebase Hosting on 18 December (`npm run export:web`, then `firebase deploy --only hosting`; replaced the 10 December build). Live and read in Chrome at https://ezmorph.app: /terms, /privacy, /support and /delete-account. NOT deployed: Cloud Functions and Firestore (`firebase functions:list` fails for this project, most likely because it is not on the Blaze plan yet, and the Firestore database is not created yet; not confirmed in the console), so sign-in works but checkout, AI edits, account deletion and AI reporting do not work live yet. Pages are cached for an hour (`max-age=3600`), so a browser can show the old page for up to an hour after a deploy.
- "100 KB" now means 102,400 bytes: `kbToBytes`, `formatKB` and `BYTES_PER_KB` in `src/features/sizes/targetSize.ts`, the 1 MB limit is 1,024 KB, and the file-size row says so. Tested in unit tests and read in Chrome (labels and note); the export itself was not re-run in a browser (only the byte math changed).
- In-app reporting of AI results (branch `feat/report-ai-and-kb-bytes`): `ReportAiResult` panel at the bottom of the AI tab, `reportAiResult` Cloud Function (`functions/src/report.ts`, rules in `reportRules.ts`), reports saved in Firestore `aiReports` (closed to clients in `firestore.rules`). Checked in Chrome up to the send: the panel opens, Send stays disabled until a reason is chosen, and with no backend it shows the "Can't reach EZMorph" error. NOT checked end to end: the function writing to Firestore (needs the Firestore emulator, which needs Java, or a deploy). Terms and Privacy now mention reports.
- Terms and Privacy corrected (branch `docs-legal/accuracy-and-links`, `LEGAL_UPDATED` now December 18, 2026). They already existed in `src/content/legal.ts` and already link from Settings, the paywall and sign-in. Changes: the AI photo wording now says we do not store them and that Google keeps them for a limited time for misuse checks; the AI processor is the Gemini API (called with an API key), not Vertex AI; Apple and the iPhone app are marked as coming later; phone sign-in SMS added; the editor's AI hint matches. Not lawyer reviewed, and the writing-polish pass was skipped on purpose for legal wording.
- Open before Play release: the AI-photo promise holds only if the Gemini key's project has Cloud Billing on; Google Play requires in-app reporting of offensive AI results (not built); `support@ezmorph.app` must exist. All are on the roadmap.
- Fixed the hidden size tabs (branch `fix/size-chip-rows-web`). Six chip rows in the editor (size groups, presets, file size, carousel, looks, text fonts) were horizontal scrollers with no scrollbar. They now use `ChipRow` in `src/components/ui.tsx`: web pages 640 px or wider wrap the chips; narrower web pages scroll sideways with a visible scrollbar; phones are unchanged. Driven in a web browser at desktop and 375 px (all 12 tabs reachable, carousel 9 and 10 slides reachable with the wheel, no console errors). Type check, lint and 29 tests pass. The Size tab is now taller on desktop, so File size and Carousel sit below the fold of the 250 px panel and need a scroll.
- Browser check of the size picker and under-N-KB export, 17 December (web build on localhost, Auth emulator, built-in browser because Claude in Chrome was not connected). Passed: 12 tabs and 56 entries (55 presets + Custom); 4K at "Under 100 KB" exported 3840×2160 at 102,082 bytes; a noisy photo that cannot fit showed "Could not get under 100 KB at this size. The smallest was 1.24 MB…" and still downloaded; App Icon at "Under 500 KB" exported 1024×1024 at 413,801 bytes; no page-level horizontal overflow at 375 px; no console errors. Not covered: the Pro paywall (the Firestore emulator needs Java, which is not installed, so Pro was forced by a temporary local patch that was reverted and never committed), real phones, Google Play.
- Found: (1) the size tab row (12 tabs) is a horizontal scroller with no visible scrollbar, and a plain mouse wheel does not scroll it, so desktop mouse users cannot reach Chat & streaming, Marketplaces, Print and Screens. (2) "Under 100 KB" means 102,400 bytes (KiB); a site that enforces 100,000 bytes would reject a 102,082-byte file. (3) The count is 55 presets plus Custom (16 + 39), not "16 + 40".
- `docs/teardown/PRD.md` is the main PRD from now on. Part A is the 90-line decision record (goals, plans, flow, build status, requirements), which wins over Part B, the Instasize teardown research. `docs/PRD.md` and the stray root `PRD.md` are deleted; `CLAUDE.md` points at the new file.
- The AI tools pull request (15) is merged into `main`. They still have not run against a real Gemini key.
- `docs/teardown/PRD.md` now uses EZMorph's real plans (Monthly $9.99 with a 3-day trial, Yearly $80, Lifetime $150) and entitlement `pro`. It also holds the release goals, non-goals, access and billing requirements (AB-1 to AB-8), build status and open questions from the product requirements.
- Added `docs/teardown/` (PRD, notes, manifest, appendix) from the Instasize teardown. It opens with a table of where it differs from EZMorph's real rules. PR #17 (39 more sizes, under-N-KB export) is merged.
- Branch `feat/exact-sizes-and-kb` (from the Instasize teardown in `C:\Boss-Claude\Projects\Framewell`): the size picker now has 12 tabs and 55 sizes plus Custom (16 original + 39 new for platforms, marketplaces, print and screens, in `src/constants/presets.ts`), and Export can aim for a file size ("Under 100 KB / 200 KB / 500 KB / 1 MB") by lowering JPG quality in steps of 8 down to 40, and says plainly when it cannot get under the limit (`src/features/sizes/targetSize.ts`). Tests added. Type check, lint and 29 tests pass. Driven in a web browser on 17 December (see above); not yet on a phone.
- None of the 39 new sizes is marked `checked`. Compare each with its platform help page and add the date before calling it official.
- Model decision (17 Dec): keep EZMORPH's paywall-first flow. Framewell's "free core, no account" idea was not adopted. The Instasize reviews hate exactly this, so revisit after launch data.
- Added the planning docs in `docs/` and moved the brand board to `docs/brand/`.
- `main` passes type check, lint and 29 tests (checked 17 December).

## Next

The next code-only step is replacing the Android billing stub with RevenueCat; everything else up to that point needs the owner's accounts or keys.

## Things that trip you up

- Expo Go can't run the app. Use a development build.
- The Android billing service is a stub that unlocks Pro without charging. It must not ship.
