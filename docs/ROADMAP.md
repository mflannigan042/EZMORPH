# Roadmap

One item at a time, top to bottom. "Owner" marks steps that need the account owner's accounts, money or keys.

## Release 1: web and Google Play

- [x] Review and merge the AI tools pull request (PR 15, merged 15 December)
- [x] Drive the size picker and the under-N-KB export in a web browser (17 December; results in HANDOVER)
- [x] Fix: the size tabs and other chip rows can't be reached with a mouse wheel on desktop web (done 18 December: `ChipRow` wraps on web pages 640 px or wider)
- [x] Compress: export format (JPG, WebP, PNG), a quality slider (40 to 100) and a custom file-size limit (10 to 20,480 KB), with the exported size and the full-quality size shown after export. Runs on the device
- [x] Enlarge (upscale) tool in the AI tab: 2x, 3x or 4x with Google's Vertex AI upscaler (`upscaleImage` function, model name and an off switch are deploy settings). Code and unit tests done; NOT yet run against Google
- [ ] Owner: turn on the Vertex AI API, give the functions' service account the Vertex AI User role, check the price per image (steps in `docs/web-payments.md`, "Enlarge photos (Vertex AI)")
- [ ] After deploy: enlarge a few real blurry photos and look at the results before advertising it. Check the Vertex AI data terms and the model's status (it is a preview model), then confirm or change the Privacy wording about Vertex AI
- [x] Custom size units and DPI with lock ratio and swap (FR-3), drag, pinch and wheel to move and zoom the photo with a Centre button (FR-4), and 20 border styles (FR-5). Built 18 December, driven in Chrome; not yet tried on a phone
- [x] Export checks and copy (FR-8, FR-9): a test for EXIF orientation and metadata stripping, the PRD no longer promises shrinking, and a Copy button on web. Built 18 December, driven in Chrome; not yet tried on a phone, Safari or Firefox
- [x] "100 KB" means 102,400 bytes (a KB is 1,024 bytes; "1 MB" is 1,024 KB). Label, limit and a note in the file-size row agree, with unit tests
- [x] Photo import (FR-1): drag and drop, paste, file dialog, HEIC on web, Camera button, Android share-in, 100 MP limit and 40 MP warning, "couldn't be opened" message. Web driven in Chrome; camera and share-in untested (need a phone and a new development build)
- [x] Fit, size picker and export gaps (FR-4, FR-2, FR-8): Stretch fit, Transparent background (PNG and WebP keep alpha, JPG fills white), a Snapchat tab, a safe-zone note field and a compared-on line on each size, a final-size summary with Check file size, Cancel on export, specific export errors, and onboarding copy that counts the looks. Built 18 December, web driven in Chrome; not tested on a phone, Safari or Firefox.
- [x] Reset all edits with a confirm (FR-10) and a Recent exports row on Projects with Edit again (FR-11). Web driven in Chrome; not tested on a phone
- [x] Redesign (19 December, branch `feat/redesign-batch-collage`): one dark theme, phone dock and desktop rail shells, Home, Resize and crop, Compress and Upscale as their own tools with Original size and a before/after slider, Batch (up to 50 photos, ZIP) and Collage (2 to 9 photos, 25 or more layouts). Driven in Chrome on the web; not tried on a phone
- [ ] Try the redesign on a real Android phone (dock, gestures, Compress estimate time, Batch memory, Collage drag and pinch, native gradient button)
- [ ] Free-form crop handles (drag the corners). Crop is fixed ratios only for now; the crop grid is a guide
- [x] Collage takes dropped photos on the web (Home, Batch and Collage all take drops)
- [x] A non-drag way to move a text or sticker layer, the photo in its frame and a photo in a Collage (sliders, which arrow keys move). Built 31 December, driven in Chrome
- [x] Dark first paint instead of white (31 December, `FIRST_PAINT_CSS`), and `robots.txt` and `sitemap.xml`
- [ ] Add a skip-to-content link
- [x] Upscale and Compress opened from Resize say which size is the photo's and which is saved (31 December)
- [x] My images (31 December): name project cards by file name or date, not only the preset
- [ ] Compare the remaining 317 sizes with their platform help pages, then mark each `checked` with the date (31 of 348 done by 19 December; the list of what was not found on an official page is in `docs/GAPS.md` and `docs/FORMATS.md`)
- [x] Instasize parity pass (19 December): size library with search, 189 filters and 12 styles, exposure/clarity/grain, 15 crop ratios, AI background removal, Batch, Collage (see `docs/FEATURES.md`). Web driven in Chrome; phones and a real Gemini key not tried
- [ ] Compare the new library sizes with their platform help pages and mark each `checked` with the date (none of the roughly 290 added on 19 December is checked)
- [ ] Test AI background removal with the real key on hair, fur, glass and a green subject; adjust the prompt or the key thresholds in `src/features/ai/chromaKey.ts` if the edges are poor
- [x] Video resizing on the web (19 December, `/video`). Driven in Chrome
- [x] Video resizing on Android (19 December): native module written and compiled, NOT run on a phone
- [ ] Owner: make a new Android development build (the video module is native code) and try `/video` on a real phone: pick, trim, each fit, a size limit, Stop, Save video, Share; try the web version in Safari and Firefox
- [ ] Owner: Firebase Blaze plan with a budget alert, and create the Firestore database. Blaze is on and the functions deployed on 19 December 2026; a $10-a-month budget alert was created on 27 December 2026 (emails at 50, 90 and 100%; it does not stop spending)
- [ ] Owner: set up the pricing of 30 December 2026: four Stripe prices (Pro and Max, monthly and yearly) and Customer Portal plan switching ([web-payments.md](web-payments.md)); Play subscriptions and RevenueCat entitlements `pro` / `max` ([android-billing.md](android-billing.md)). The Stripe half is done and live in test mode (31 December)
- [ ] Test in-app plan changes on Android against Google Play (built, never run; see android-billing.md)
- [x] Owner: set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (test mode), then deploy functions and rules
- [x] AI edits no longer need a `GEMINI_API_KEY`: they run on Google Cloud and are billed to the Firebase project
- [ ] Test one of each AI edit on the live site, Enlarge included (one edit confirmed on 31 December)
- [x] App Check on the AI functions, server and website code (30 December). Published on 31 December, in log mode
- [ ] Owner: watch the log for a few days, then set `APP_CHECK=enforce` ([app-check.md](app-check.md))
- [ ] App Check on Android (Play Integrity), with the Play Store step and before the first public Play release
- [x] Firebase Authentication, SMS region policy: United States only (set 27 December 2026; the list was empty before, which blocks every text). A real sign-in text is not confirmed yet
- [x] In-app "Report an AI result" in the AI tab (text only, no photo; reasons plus a note; `reportAiResult` function, `aiReports` collection, 10 a day per user, deleted with the account)
- [ ] Owner: deploy the `reportAiResult` function and the new Firestore rules, then check one report appears in the `aiReports` collection in the Firebase console
- [ ] Owner: the AI-generated content declaration in Play Console (the in-app reporting it asks for now exists)
- [ ] Someone has to read `aiReports` (Firebase console for now). Decide who and how often before launch
- [ ] Test web checkout end to end on the deployed site
- [ ] Deploy the web app to `ezmorph.app`
- [ ] Owner: Google Play developer account and RevenueCat account
- [x] Replace the Android billing stub with RevenueCat, writing `entitlements/{uid}` (code done; Play products, RevenueCat project, keys, deploy and a phone test are owner steps in [android-billing.md](android-billing.md))
- [ ] Android development build, then test sign-in, editor, export and projects on a real phone
- [ ] Owner: lawyer review of Terms and Privacy (auto-renewal and cancellation rules, Stripe as seller of record, using a personal name instead of an LLC)
- [x] (31 December) Owner: make sure `support@ezmorph.app` is a working mailbox
- [ ] Owner: Stripe live mode (steps in [web-payments.md](web-payments.md))
- [ ] Remove the "Preview build" and "Test mode" notes as each part goes live
- [ ] Store listing: drafted in `store/play/` (text, icon, banner, screenshots); retake the screenshots on a phone and enter it in Play Console.
- [ ] Owner: make the upload key and set the signing secrets ([play-release.md](play-release.md)), then run the Android release workflow once.
- [ ] Data safety form: answers written in [play-data-safety.md](play-data-safety.md), owner enters them in Play Console
- [ ] Work through [CHECKLIST.md](CHECKLIST.md)

## Release 2: iPhone

- [ ] Owner: Apple Developer account
- [ ] Sign in with Apple on iOS and web
- [ ] RevenueCat for Apple purchases
- [ ] Revoke the Apple token on account deletion
- [ ] App Store build and listing
