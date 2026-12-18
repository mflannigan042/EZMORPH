# Gaps against the PRD

What `docs/teardown/PRD.md` asks for that the build does not do yet, found by reading the PRD, the roadmap, the handover and the checklist against the code on 18 December 2026. "Not built" means it was not found in `src/`. Nothing here was run on a phone. Tick or delete a line when it is done, and keep `ROADMAP.md` as the order of work.

FR numbers below are Part B's (the Instasize research section of the PRD), not Part A's.

## Features

- [x] **FR-1 Import.** Built on 18 December: drag and drop, paste and the file dialog on web (JPG, PNG, WebP, GIF, HEIC), a Camera button on phones, share into the app on Android, a 100 MP limit with a 40 MP warning, and a message when a photo can't be opened (the last good photo comes back). HEIC is converted with `heic2any` (lazy-loaded). Driven in Chrome: JPG, PNG, WebP, GIF, paste, a text file (refused), a 120 MP header (refused before decoding), a real 41 MP photo (warning), a corrupt PNG (message and revert), a real HEIC from a phone (converted and opened in about 6 s). **Not tested:** the camera button and share-in (no phone or emulator here; share-in needs a new development build), the web file dialog itself (same code path as drop), HEIC on Safari. Not built: web share target, batch import, extra frames of an animated GIF.
- [x] **FR-3 Custom size.** Built on 18 December: px, in and cm with 72, 150 or 300 DPI, lock ratio, swap. Driven in Chrome (1234 × 567 px exported at exactly 1234 × 567). Not checked on a phone keyboard.
- [x] **FR-4 Fit.** Built on 18 December: drag to move the photo, two-finger pinch and mouse wheel to zoom, a Centre photo button. Drag, wheel and Centre driven in Chrome. Pinch and touch drag are not tested on a real phone. Later on 18 December: **Stretch** (fills the frame exactly, so the photo is distorted; a hint says so) and a **Transparent** background (checkerboard in the preview, PNG and WebP keep alpha 0, JPG is filled white and the app says so). Driven in Chrome: the exported PNG and WebP have alpha 0 at the corners, the JPG is white there.
- [x] **FR-5 Borders.** Built on 18 December: 20 original styles in a Border style row with a colour picker. All 20 exported at 1080 × 1080 in Chrome and looked at. Not checked on a phone.
- [x] **FR-8 Export.** Format, quality and file-size limit were done in PR 26. On 18 December the orientation and location claims got a unit test (`src/features/editor/exportPrivacy.test.ts`, CanvasKit): EXIF orientation 6 and 8 turn the photo the right way, and JPG, WebP and PNG exports carry no EXIF, GPS, IPTC or text metadata. The PRD now matches `DECISIONS.md`: the export never shrinks. Not checked: the native Skia build on iPhone and Android, and a real phone photo. Later on 18 December: the Size tab has a **Your export** block with the final size, format, quality and limit and a **Check file size** button that runs the same quality search as Export and saves nothing; Export has a **Cancel** button; and failures say what went wrong (out of memory, encoding, saving) instead of one generic message. Driven in Chrome; Cancel and the save-failure messages are covered by unit tests only, and none of this ran on a phone.
- [x] **FR-9 Save and share.** Built on 18 December: a Copy button on web puts the edit on the clipboard as a PNG at the preset size (browsers only accept PNG there). It is hidden on phones and for carousels. Driven in Chrome; not tried in Safari or Firefox, and the pasted result was not read back.
- [x] **FR-10 Reset.** Built on 18 December: a Reset link on the size line (under the top bar, so it fits a 375 px phone) with an inline Reset or Keep confirm. It puts every edit back to the defaults, keeps the photo, and is one undoable step. Driven in Chrome: Keep cancels, Reset restores IG Portrait, Undo brings the edit back. Undo stays at 60 steps; the PRD now says 60.
- [x] **FR-11 Recents.** Built on 18 December: a successful export stamps the project (`exportedAt`), and the Projects screen has a Recent exports row of the last 12 exports (thumbnail, label, date, Edit again, which reopens the project with its settings). Decided with the owner: the full project list stays and nothing is deleted automatically, so storage still grows with every photo (each project keeps a copy of the original). Driven in Chrome: the row appears after an export and survives a reload, Edit again restores the saved size, a photo that was never exported is not in the row. The 12 cap is covered by unit tests only. Not tested on a phone.
- [ ] **FR-12 to 14.** Batch resize, on-device background removal, upscale and de-blur. Upscale is in progress (Vertex AI); the other two are deferred with no roadmap line.
- [ ] **FR-15 Purchases.** RevenueCat is not installed. On phones, "Restore purchases" (paywall and Settings) now calls `billing.restore()`, which never unlocks Pro: the preview stub only reports what the session already has, so a real restore waits for RevenueCat (`TODO(revenuecat)` in `src/lib/billing/index.ts`).
- [x] **FR-16 Settings.** Built on 18 December: Default export format (JPG, WebP, PNG; new edits start with it), Delete local data (confirm step; removes saved projects and original photos and the saved preferences, keeps the account, plan and onboarding flag) and Restore purchases (phones). Driven in Chrome (choice persists over a reload and reaches the editor; Keep leaves the data, Delete empties IndexedDB). **Not tested:** any of it on a phone, and the web restore path (the button is hidden on web, where Pro comes from Firestore). Not built: a strip-metadata toggle, because exports already carry no metadata (see FR-8), so there is nothing to switch.
- [ ] **FR-17 Size pages.** `/sizes/[platform]` and `/compress/[kb]` SEO pages do not exist, and `public/` has no `robots.txt` or sitemap. The app is a single-page app, so these need a separate static site. Nobody has planned one and the roadmap has no line for it.
- [ ] **FR-18 Consent and analytics.** There is no analytics, so no consent is needed. It also means the PRD's success measures can't be measured.

## Across the whole app

- [ ] **Error reporting.** Sentry is not installed. The checklist item for it is open, and "crash-free sessions" is a PRD release gate with no way to measure it.
- [ ] **Success numbers.** Trial starts, trial-to-paid and refunds targets were never set.
- [x] **Public pages.** Done on 18 December: each of `/terms`, `/privacy`, `/support` and `/delete-account` has its own title, description, canonical link and share tags (`src/content/pageMeta.ts`), written into a static copy of the page by `scripts/seo-pages.mjs` after `npm run export:web` (so crawlers and link previews without JavaScript see them) and set again in the app by `PageHead`. Also added: a PWA manifest with 192 and 512 icons (`public/manifest.webmanifest`), `SoftwareApplication` JSON-LD with no invented rating, and a check that the viewport never blocks pinch zoom (it did not). Firebase Hosting got `cleanUrls` so `/terms` serves `terms.html`. Checked in Chrome against the exported site. **Not done:** deploy (the live site still has the old pages until `firebase deploy --only hosting`), Google's Rich Results test, installing the PWA, and any service worker (so no offline use). Android is not named in the JSON-LD until the app is live.
- [x] **Accessibility (audit, reduced motion, 44 px, contrast).** Done on 18 December, see `docs/ACCESSIBILITY.md`: axe-core on nine screens (now zero violations), every target 44 px or more, a contrast test on the brand tokens, reduced-motion handling, a visible focus ring, keyboard sliders. Web only.
- [ ] **Accessibility still open.** Keyboard crop handles and arrow-key nudging, screen-reader text for the crop size and canvas, a run with VoiceOver, TalkBack or NVDA, and a check on real phones (large text, reduce motion). Details in `docs/ACCESSIBILITY.md`.
- [ ] **Performance and offline.** Budgets (150 KB JS before interaction, a 3 s export of a 12 MP photo on a mid-range Android, at most two full-size bitmaps) and offline use were never measured.
- [ ] **Audits with no record.** Hallmark audit and `sloplint --render`, the `security-review` pass before the Play test, and a code-cleanup log (`CHECKLIST.md` has no section for one).
- [ ] **Sample photos.** One (`assets/images/sample.jpg`), where the PRD says four with credits.
- [ ] **Licences.** "Sticker art, fonts and marketing images are original or licensed" is unchecked.
- [ ] **Size checks (FR-2).** Presets now have a `safeZone` note field, show "Compared with <site> on <date>" or "Not yet compared" in the Size tab, and Snapchat has a tab with one preset. On 18 December 2026 seventeen sizes were compared with an official help page and marked `checked`: YouTube thumbnail (16:9, 640 px minimum width) and banner (2560 × 1440, 1235 × 338 safe area), LinkedIn banner (1584 × 396), Pinterest pin (1000 × 1500), Discord server banner (960 × 540), Shopify product image (2048 × 2048), Instagram portrait, square and landscape (Meta's Instagram Feed ad page: 1.91:1 to 4:5, at least 1080 × 1080), Story / Reels (Instagram Stories ad page: 1080 × 1920 recommended), Facebook post (1.91:1 supported in Feed), Facebook square (1080 × 1080 minimum) and Facebook story (9:16 recommended), X post (1920 × 1080, 16:9, from X's ad specs page; it was 1600 × 900 until then), X profile photo (400 × 400), X header (1500 × 500, with X's note that 60 px top and bottom can be cropped) and Snapchat Snap / Story (Snapchat's ad-format page: 9:16, 720 × 1280 listed, and a 1080 × 1920 chat background; 1080 × 1920 is the same ratio at higher resolution). Several of the Meta pages describe **ad** requirements, since Meta publishes no size page for ordinary posts, and the Facebook post size matches a supported ratio, not a listed pixel size. **The other 38 are not compared.** Not found on an official page: Instagram grid (3:4) and profile photo; Facebook cover, event, group and profile photo; TikTok profile photo (TikTok's ad pages list 9:16 at 540 × 960 or more and a 98 × 98 ad profile image, neither is a preset); Twitch; the marketplaces, print and screens. Snapchat's page gives no safe-zone numbers, so none was written. Safe-zone notes exist only for the YouTube banner and X header.
- [x] **Wrong copy.** Onboarding said "30+ looks"; it now reads the count from `LOOKS` (15).

## Release steps with no roadmap line

- [ ] **Play closed test.** 12 testers for 14 days is the longest lead time. Nothing covers recruiting testers or starting the clock.
- [ ] **Play listing.** 512 px icon, 1024×500 feature graphic, 1080×1920 screenshots, short and long description (through `human-writing`), content rating, target audience, and the account-deletion URL in the data safety form.
- [ ] **Play subscriptions.** Monthly with a 3-day trial offer, yearly, and a one-time lifetime product, linked to RevenueCat.
- [ ] **Production Android build.** No step for the signed `.aab` (`eas build -p android --profile production`).
- [ ] **Name check.** Trademark check for "EZMorph".
- [ ] **Live web launch checks.** Search Console, a three-width Chrome pass, and Hallmark and sloplint on `ezmorph.app`.

## Open questions still unanswered

- What numbers count as a good launch?
- Spanish and Portuguese at launch, or English only?
- Ship a Plus tool before launch?
- Which slogan wins, the brand board's or the app's?
- Is `gemini-nano-banana-3` a real model name? No AI edit has run with a real key.
- `mflannigan042/EZMORPH` is public, and the Firebase client config files are committed. Confirm that is intended.

## The docs contradict themselves

- [ ] The PRD numbers FR-1 to FR-10 twice (Part A and Part B), and AB-1 to AB-8 repeat Part A.
- [ ] PRD Part B's status table still says "16 sizes".
- [ ] `PRD-appendix/presets.md` is named in the PRD but does not exist.
- [ ] `HANDOVER.md` says "Last updated 17 December" but records 18 December work.
- [ ] `ROADMAP.md` leaves "Deploy the web app to ezmorph.app" unchecked, though hosting was deployed on 18 December.
- [ ] 13 remote branches show as unmerged, mostly left over from squash merges. Check each before deleting.
