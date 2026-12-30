# EZMorph

Easy Editing. Extraordinary Results.

EZMorph fits any photo to any social feed without cropping, then styles it with borders, filters, text and AI tools. One Expo codebase builds the iPhone, Android and web apps.

## Run it

```bash
npm install        # also copies Skia's web runtime into public/
npm run web        # open in a browser
npm run ios        # iPhone development build (needs a Mac with Xcode; or use EAS: eas build --profile development)
npm run android    # Android development build
```

## Releases

1. **Release 1: web app + Google Play, with the AI tools included.**
2. **Release 2: iPhone and Apple sign-in**, once the Apple Developer account is paid for.

## Status

| Area | State |
| --- | --- |
| Onboarding, sign-in, plans (`/paywall`), settings screens. Three plans: Free $0, Pro $12.99 a month or $79.99 a year, Max $29.99 a month or $199.99 a year (`src/constants/plans.ts`) | Built; the new plans need the Stripe, RevenueCat and Play setup in [docs/web-payments.md](docs/web-payments.md) and [docs/android-billing.md](docs/android-billing.md), and a Functions redeploy |
| Editor: 348 sizes in 89 destinations with search (see [docs/FEATURES.md](docs/FEATURES.md)) + custom size, no-crop fit, zoom, rotate/flip, a crop box you drag, 15 crop shapes, blur/color/gradient borders, corners, shadow, 22 filters, exposure, contrast, saturation, warmth, tint, clarity, fade, grain, vignette, sharpen, undo/redo | Built; web driven in Chrome, phones need a development build |
| Batch (up to 50 photos, 10 on Free, one size or each photo's own shape, format, quality, file-size limit; ZIP on web, photo library on phones) and Collage (26 layouts for 2 to 9 photos, spacing, corners, background, any size, open in the editor) | Built; web driven in Chrome, phones need a development build |
| Video resizing (`/video`: destination size or keep shape, trim, MP4 or WebM, quality or a file-size limit, keep or drop sound; made on the device, never uploaded) | Web built and driven in Chrome. Android built (native module, MP4 only) and compiled, **never run on a phone**; needs a new development build. See [docs/FEATURES.md](docs/FEATURES.md) |
| Firebase sign-in on web (Google, email link, phone code) | Built; Apple after Apple Developer approval |
| Firebase sign-in on iPhone and Android (Apple on iPhone, Google, email + password, phone code; Android can finish web email links) | Built; needs a development build to test |
| Web payments: Stripe Checkout with Managed Payments (three monthly plans, no trial), Customer Portal, webhook-driven plan access | Built and tested in Stripe test mode; needs a Firebase deploy ([docs/web-payments.md](docs/web-payments.md)) |
| Android payments (Google Play Billing via RevenueCat) | Release 1. Built (RevenueCat SDK, `revenuecatWebhook` writes the same `entitlements/{uid}` Stripe does); needs a Google Play developer account and RevenueCat project, see `docs/android-billing.md` |
| iPhone app, Sign in with Apple, Apple payments | Release 2, after the Apple Developer account is paid for. Not needed for launch |
| Export and share (full-size JPG; save to Photos + share sheet on phones, download or share on web) | Built |
| Text (any number of text boxes, 15 fonts, 12 colors, alignment, shape behind text, outline, shadow, rotation, drag to place; arrows, symbols and emoji in text) | Built; tested on web, phones need a development build |
| Stickers (15 original shapes, arrows and frames, 24 emoji; size, rotation, color, drag to place) | Built; tested on web, phones need a development build |
| Carousel splitter (2–10 seamless slides, exported in posting order) | Built; tested on web, phones need a development build |
| Saved projects (autosave on the device, Projects screen to reopen or delete) | Built; tested on web, phones need a development build |
| Terms of Service, Privacy Policy, Support pages (public: /terms, /privacy, /support) | Built; have a lawyer review before launch |
| Account deletion (Settings, plans screen, and public /delete-account page) | Built; needs the Cloud Functions deploy |
| AI Expand, background removal, background swap, object removal (AI tab; paid plans only: 75 / 200 a month on Pro / Max, counted server-side; usage shown in Settings) | Built (`aiEdit` function + AI tab); needs the Vertex AI API and role on the Firebase project, a Functions deploy and a live test ([docs/web-payments.md](docs/web-payments.md)) |
