# EZMorph

Easy Editing. Extraordinary Results.

EZMorph fits any photo to any social feed without cropping, then styles it with borders, filters, text and AI tools. One Expo codebase builds the iPhone, Android and web apps.

## Run it

```bash
npm install        # also copies Skia's web runtime into public/
npm run web        # open in a browser
npm run ios        # iPhone (needs a development build: Skia and the image picker use native code)
npm run android    # Android
```

## Status

| Area | State |
| --- | --- |
| Onboarding, sign-in, paywall, settings screens | Built; sign-in and payments run in preview mode |
| Editor: sizes, no-crop fit, zoom, blur/color/gradient borders, corners, shadow, 9 looks, adjustments | Built |
| Firebase sign-in on web (Google, email link, phone code) | Built; Apple after Apple Developer approval |
| Firebase sign-in on iPhone and Android | Next (needs corrected config files) |
| RevenueCat plans and trial | Next |
| Export and share | Next |
| Text captions | Next |
| AI Expand, background swap, object removal | After payments |
