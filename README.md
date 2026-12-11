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

## Status

| Area | State |
| --- | --- |
| Onboarding, sign-in, paywall, settings screens | Built |
| Editor: 16 sizes + custom size, no-crop fit, zoom, rotate/flip/crop, blur/color/gradient borders, corners, shadow, 15 looks, adjustments, undo/redo | Built |
| Firebase sign-in on web (Google, email link, phone code) | Built; Apple after Apple Developer approval |
| Firebase sign-in on iPhone and Android (Apple on iPhone, Google, email + password, phone code) | Built; needs a development build to test |
| Web payments: Stripe Checkout with Managed Payments, 3-day trial, Customer Portal, webhook-driven Pro access | Built and tested in Stripe test mode; needs a Firebase deploy ([docs/web-payments.md](docs/web-payments.md)) |
| iPhone and Android payments (RevenueCat) | Preview stub; needs App Store and Google Play accounts |
| Export and share (full-size JPG; save to Photos + share sheet on phones, download or share on web) | Built |
| Text (any number of text boxes, 15 fonts, 12 colors, alignment, shape behind text, outline, shadow, rotation, drag to place; arrows, symbols and emoji in text) | Built; tested on web, phones need a development build |
| Stickers (15 original shapes, arrows and frames, 24 emoji; size, rotation, color, drag to place) | Built; tested on web, phones need a development build |
| Carousel splitter (2–10 seamless slides, exported in posting order) | Built; tested on web, phones need a development build |
| Saved projects (autosave on the device, Projects screen to reopen or delete) | Built; tested on web, phones need a development build |
| Terms of Service, Privacy Policy, Support pages (public: /terms, /privacy, /support) | Built; have a lawyer review before launch |
| Account deletion (Settings, paywall, and public /delete-account page) | Built; needs the Cloud Functions deploy |
| AI Expand, background swap, object removal | After payments |
