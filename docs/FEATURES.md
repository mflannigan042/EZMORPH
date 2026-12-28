# Feature coverage

What the Instasize-style feature list asks for, and where each item is in EZMorph. Written 19 December 2026 after a parity pass. The competitor's names, screens and copy are not used: this is a checklist of capabilities only. "Driven in Chrome" means a web build was used in a browser. Nothing here has been run on a phone or against a real Gemini key.

## Core tools

| Capability | In EZMorph | State |
| --- | --- | --- |
| Resize for Instagram, Discord, YouTube, TikTok, WhatsApp, LinkedIn, X, Facebook (and more) | Size tab: 348 sizes in 89 destinations, 12 categories, search ("story", "steam", "1080x1350", "9:16") | Built, driven in Chrome |
| AI image expansion | AI tab, AI Expand (fills the chosen size). EZMorph's own name for what Instasize calls Magic Fill | Built, not run with a real key |
| Background removal | AI tab, Remove background: transparent result, export as PNG or WebP | Built, driven in Chrome with a stubbed AI reply, not run with a real key |
| Image upscaling | AI tab, Enlarge 2x to 4x (Vertex AI) | Built, not run with a real key |
| Conversion JPG / PNG / WebP | Size tab Format, and in bulk in Batch | Built |
| Compression | Quality slider and "under N KB" limits (10 to 20,480 KB), also in Batch | Built |

## Published feature set

| Capability | In EZMorph | State |
| --- | --- | --- |
| Photo resizing | Editor, Batch | Built |
| **Video resizing** | `/video` (Video in the top bar, and on Projects; web and Android): destination size or keep shape, trim, MP4 (or WebM on the web), quality or a file-size limit (10, 25, 50, 100 MB), keep or drop sound | Web built, driven in Chrome; **Android built and compiled, never run on a phone** (see below) |
| Crop and aspect-ratio controls | Crop tab: Original, Match size, 1:1, 4:5, 5:4, 3:4, 4:3, 2:3, 3:2, 16:9, 9:16, 21:9, 2:1, 1:2, 1.91:1, plus zoom, move, rotate, flip | Built |
| Colour editing | Filter tab: exposure, brightness, contrast, saturation, warmth, tint, clarity, fade, grain, vignette, sharpen | Built; clarity and grain shaders looked at in Chrome |
| Filters and presets (130+) | 21 filters in 5 families, each a shader effect or color grade (28 December; replaced 97 look-alike color filters) | Built |
| Photo collages | `/collage` (Collage in the top bar, and on Projects): 26 layouts for 2 to 9 photos, spacing, edge space, rounded corners, background, any destination size, Edit further | Built, driven in Chrome |
| Magic Fill / expansion | AI Expand | Built (see above) |
| Object removal | AI tab, Remove object | Built, not run with a real key |
| Background removal | see above | Built |
| Batch editing | `/batch` (Batch in the top bar, and on Projects): up to 50 photos, one size or each photo's own shape, format, quality, size limit, optional look; ZIP on web, photo library on phones | Built, driven in Chrome (5 photos) |

## Sizes

All of these are in the library: Instagram (post, portrait, story, reel, profile…), Facebook, TikTok, X, LinkedIn, Pinterest, Snapchat, Threads, Reddit, Tumblr, Mastodon, Bluesky, Telegram, WhatsApp, Discord, Slack, Microsoft Teams, Zoom, YouTube, Twitch, Kick, Spotify and other music services, Etsy, Shopify, Amazon, eBay, Poshmark, Depop, Mercari, Walmart, Behance, Canva, Steam, app store and Google Play art, display ads, favicons and link previews, print and ID sizes, screens, resolutions and aspect ratios. The exact sizes from the brief are pinned by a test (Instagram Portrait 1080×1350, Story 1080×1920, YouTube Thumbnail 3840×2160, TikTok Story 1080×1920, Facebook Cover 851×315, LinkedIn Post 1200×627, Pinterest Pin 1000×1500, Shopify Product 2048×2048).

Caveats:

- The data is in `src/constants/sizeLibrary.ts`. The sizes were written from public platform knowledge, not copied from a competitor. **None of the roughly 290 added on 19 December is marked `checked`**; the picker says "Not yet compared with <site>". 17 of the older 55 are checked. Compare each with the platform's help page before calling it official (convention in `docs/DECISIONS.md`).
- Sizes with a side under 64 px (320×50 banners, 32 px favicons) are left out; custom sizes start at 64.
- Found only through a search alias, not as their own destination: DoorDash, Uber Eats, Grubhub, OpenTable, Yelp, Square and Toast (under Food & restaurants), and Pitch, Prezi, Visme and Gamma (under Slide decks). Not in the library at all: Ko-fi and Game Jolt. Kick has a minimal group.

## Video resizing: web and Android

Built on 19 December. The web version was driven in Chromium. The Android version was written and compiled but **has not been run on a phone or emulator**.

**What it does.** Choose one video (up to 500 MB), optionally trim it, pick a destination from the size picker (or keep its shape and choose a longest side), then Fill frame, No crop (black bars) or Stretch. Output is MP4 or WebM, at Small file, Balanced or Best quality, or aimed at a file-size limit. Sound can be kept or dropped. The result plays in a preview and downloads. It uses Mediabunny (WebCodecs) in the browser, so the video is never uploaded and the Privacy Policy is unchanged.

**Driven in Chromium (headless, H.264 and VP9 encoders present):**

- 1280×720 MP4 with sound, trimmed from 2 s, to Instagram Story 1080×1920 gave H.264 1080×1920, 4.0 s, AAC. Fill frame cropped the middle and No crop left black bars (frames compared by eye).
- WebM output (VP9 and Opus), keep-shape 640 px from a WebM source with sound dropped, and a 10 MB limit on a 477 MB, 60 s source (came out at 10.0 MB, in 34 s). A loose limit is capped so it doesn't make the file bigger than needed.
- Stop mid-run, a PNG chosen by mistake, and a truncated MP4 each gave a plain message. The result plays in a 390 px wide window and downloads as `name-WxH.mp4`.

**Not tried:** Safari, Firefox, iPhone, a source with rotation metadata, 4K or videos over a minute or two of real footage, and a browser with no H.264 encoder (the screen then marks MP4 "Not in this browser" and switches to WebM; that branch is written but only the supported case was seen). Output sizes are made even (video encoders need it), so 851×315 becomes 850×314 and the screen says so.

**Limits to know.** The file is built in memory, hence the 500 MB cap. Quality aims are the library's presets, not frame-by-frame tuned. The file-size limit is a bitrate aim and can land a little over; the result says so. Mediabunny is MPL-2.0 and used unmodified.

**Android (release 1): written, compiled, not run.** `modules/ezmorph-video` is a local Expo module in Kotlin on Android Media3 Transformer 1.11.1. `probe` reads size (rotation applied), length and whether there is sound; `transform` resizes with Media3's `Presentation` effect (Fill frame is scale-to-fit-with-crop, No crop is scale-to-fit with black bars, Stretch is stretch-to-fit), trims with a clipping configuration, sets the video bitrate, can drop the sound, reports progress and can be cancelled, and writes an H.264 and AAC MP4 into the app cache; `saveToMovies` copies it to Movies/EZMorph through MediaStore (Android 10 and later, no permission needed). `src/features/video/resizeVideo.ts` wraps it, picks the video with the system photo picker, and shares through the share sheet. The same `/video` screen is used. Quality levels become a bitrate through `qualityBitrate` (pure, tested); a file-size limit is the same aim as on the web.

What was checked: the Kotlin compiled with Gradle against the real Media3 1.11.1 and Expo modules (`:ezmorph-video:compileDebugKotlin`), the TypeScript, lint and unit tests pass, and autolinking finds the module. **What was not:** anything at run time. No phone or emulator was available (no hardware virtualisation in the build machine). So untested: picking a video, probing a portrait phone video, trimming, each fit mode, the bitrate and file-size limit, progress, Stop, an encoder that can't make the size (the module returns the size it made and the screen says so), saving to Movies, and Share. Try these on a real phone with a new development build (`docs/CHECKLIST.md`).

Android limits to know: MP4 only (no WebM); the input is capped at 1 GB because the picker copies it into the app first; a long job is not kept alive in the background (no foreground service), so keep the screen open; Android 9 and older can't save to Movies (Share works); no preview player on phones (add `expo-video` if wanted, it is another native module). iPhone has no video: the buttons are hidden and the route says so.

## Things that are not what they may look like

- AI tools, including background removal, send the photo to Google (Gemini) for that one edit. Everything else here, including Batch and Collage, stays on the device. The Privacy Policy says the same; the Terms list of AI tools was updated and `LEGAL_UPDATED` bumped.
- Background removal depends on the AI painting a flat green background. A strongly green subject (a bright leaf) is partly removed; hair, fur and glass have not been looked at with real results.
