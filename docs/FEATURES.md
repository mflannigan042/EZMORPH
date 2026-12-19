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
| **Video resizing** | none | **Not built** (see below) |
| Crop and aspect-ratio controls | Crop tab: Original, Match size, 1:1, 4:5, 5:4, 3:4, 4:3, 2:3, 3:2, 16:9, 9:16, 21:9, 2:1, 1:2, 1.91:1, plus zoom, move, rotate, flip | Built |
| Colour editing | Filter tab: exposure, brightness, contrast, saturation, warmth, tint, clarity, fade, grain, vignette, sharpen | Built; clarity and grain shaders looked at in Chrome |
| Filters and presets (130+) | 189 filters in 13 families, filter strength, 12 one-tap styles | Built |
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

## Video resizing: not built

Reasons, and the options when the owner wants it:

1. **Web:** needs WebCodecs (Chrome, Edge, Safari 16.4+; Firefox is partial). MP4 (H.264) encoding is missing in some browsers and in the Chromium used for testing here, so a test would only cover WebM. A library such as Mediabunny would do the work in the browser with no upload.
2. **Android (release 1):** needs a native module. FFmpeg-Kit is retired; the realistic path is a small Expo module on Android Media3 Transformer, which needs a development build and a phone to test. Neither was available here.
3. A web-only tool would leave Android without the feature and would sit awkwardly with the "web and Google Play" launch.

Suggested order if it is wanted: web (Mediabunny, MP4 where the browser can, WebM otherwise, a clear message when it can't) and then the Android module. It would use the same `SizePicker` and the Batch screen's progress and cancel.

## Things that are not what they may look like

- AI tools, including background removal, send the photo to Google (Gemini) for that one edit. Everything else here, including Batch and Collage, stays on the device. The Privacy Policy says the same; the Terms list of AI tools was updated and `LEGAL_UPDATED` bumped.
- Background removal depends on the AI painting a flat green background. A strongly green subject (a bright leaf) is partly removed; hair, fur and glass have not been looked at with real results.
