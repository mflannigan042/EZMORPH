# Roadmap

One item at a time, top to bottom. "Owner" marks steps that need the account owner's accounts, money or keys.

## Release 1: web and Google Play

- [x] Review and merge the AI tools pull request (PR 15, merged 15 December)
- [x] Drive the size picker and the under-N-KB export in a web browser (17 December; results in HANDOVER)
- [x] Fix: the size tabs and other chip rows can't be reached with a mouse wheel on desktop web (done 18 December: `ChipRow` wraps on web pages 640 px or wider)
- [ ] Decide what "100 KB" means (100,000 or 102,400 bytes) and make the label and the limit agree
- [ ] Compare each of the 39 newer sizes with its platform help page, then mark it `checked` with the date
- [ ] Owner: Firebase Blaze plan with a budget alert, and create the Firestore database
- [ ] Owner: set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `GEMINI_API_KEY`, then deploy functions and rules
- [ ] Owner: make sure the `GEMINI_API_KEY` comes from a Google Cloud project with Cloud Billing on (the Privacy Policy says Google does not use AI photos to improve its products; that holds only for paid use)
- [ ] Test one of each AI edit with the real key
- [ ] In-app way to report or flag an offensive AI result without leaving the app, and the AI-generated content declaration in Play Console (Google Play requires both for apps that generate AI content)
- [ ] Test web checkout end to end on the deployed site
- [ ] Deploy the web app to `ezmorph.app`
- [ ] Owner: Google Play developer account and RevenueCat account
- [ ] Replace the Android billing stub with RevenueCat, writing `entitlements/{uid}`
- [ ] Android development build, then test sign-in, editor, export and projects on a real phone
- [ ] Owner: lawyer review of Terms and Privacy (auto-renewal and cancellation rules, Stripe as seller of record, using a personal name instead of an LLC)
- [ ] Owner: make sure `support@ezmorph.app` is a working mailbox
- [ ] Owner: Stripe live mode (steps in [web-payments.md](web-payments.md))
- [ ] Remove the "Preview build" and "Test mode" notes as each part goes live
- [ ] Store listing: text, screenshots, data safety form
- [ ] Work through [CHECKLIST.md](CHECKLIST.md)

## Release 2: iPhone

- [ ] Owner: Apple Developer account
- [ ] Sign in with Apple on iOS and web
- [ ] RevenueCat for Apple purchases
- [ ] Revoke the Apple token on account deletion
- [ ] App Store build and listing
