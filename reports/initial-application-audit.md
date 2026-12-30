# Initial application audit

Phase 1 of the marketing directive. Audited on 30 December 2026 against `main` at commit `0fd1865`. No application code was changed.

**How to read the evidence labels**

| Label | Meaning |
| --- | --- |
| **Ran** | I used it in a browser or ran the check myself on 30 December |
| **Code** | I read it in the source; I did not see it run |
| **Docs** | The repository's own notes say so; I did not verify it |
| **Inferred** | My conclusion from the above; could be wrong |

"Ran" on the web app means a local build of this commit in headless Chromium, signed in to a throwaway account on local Firebase emulators. The live site serves the same version: its editor, plans, collage and video files have the same content hashes as my build. I did not sign in to the live site, spend an AI edit, make a purchase, or use an Android device.

## 1. What matters most

1. **The app can't earn money yet.** The live plans screen says checkout is in Stripe's test mode (Ran). The newest Android build has no RevenueCat key, so it can't sell plans (Ran, from its build log).
2. **The live website measures nothing.** Usage statistics and error reporting are both compiled out of the version online now, because it was built without their keys (Ran). Any visitors arriving today are not counted.
3. **The plans in the app are not the plans in the directive.** The app has Free, Pro, Ultimate and Max. The directive describes Free, Pro and Max, with premium filters and borders locked and higher export allowances on Max. None of those locks or export limits exist (Code, Ran).
4. **Part of what Ultimate and Max sell can't be used in the editor.** They advertise 4 and 8 AI edits at once. The editor starts one and disables the button until it finishes (Ran). The server does allow more, so separate browser tabs should work (Inferred).
5. **AI pictures probably come back at about 1 megapixel.** The app doesn't ask for a size, and Google's default is 1K. A 12-megapixel phone photo would lose most of its detail (Code plus Google's guide; not run against Google). Don't advertise AI output as high resolution until this is tested.
6. **Android is unproven.** The project notes repeatedly say features were not checked on a phone, and Android video has never been run (Docs).
7. **AI cost is not the problem; the daily cap is.** An AI edit costs about 3.5 cents. But all customers together share 150 AI edits a day by default, which about 75 Pro customers using their full allowance would exhaust.

## 2. Technology and architecture

| Area | What is there | Evidence |
| --- | --- | --- |
| App | One Expo SDK 58 / React Native 0.88 codebase in TypeScript for web, Android and later iPhone | Code |
| Editing engine | Skia (CanvasKit on web). The same canvas draws the preview and the exported file | Code |
| Web hosting | Firebase Hosting, single-page app at `ezmorph.app` | Ran |
| Backend | Firebase Cloud Functions, Node 22, `us-central1`, at most 10 instances per function | Code |
| Database | Firestore, holding only plans, Stripe links, AI counts and AI reports. No photos or projects | Code |
| Saved work | On the device only (browser storage or app files). It does not sync between devices | Code |
| Sign-in | Firebase Auth: Google, email, US phone. Web email is a link; Android email is a password. Apple is not on yet | Code; web email Ran |
| Web payments | Stripe Checkout with Managed Payments, Customer Portal, webhook | Code |
| Android payments | Google Play Billing through RevenueCat | Code; never run (Docs) |
| Checks | Type check and functions build pass; 486 app tests and 67 server tests pass; lint has 1 warning, 0 errors | Ran |

**Server functions:** `createCheckoutSession`, `createPortalSession`, `stripeWebhook`, `revenuecatWebhook`, `syncPlayEntitlement`, `aiEdit`, `upscaleImage`, `getAiUsage`, `reportAiResult`, `deleteAccount`. I could not confirm which versions are deployed.

## 3. What customers can actually do

| Feature | Web | Android | Plan |
| --- | --- | --- | --- |
| Resize to a preset: 348 sizes, or a custom size | **Works** (Ran: exact 1080 × 1350 JPG) | Built, not confirmed on a phone | Free |
| Fit the whole photo with a blurred background, no crop | **Works**, and is the default (Ran) | Built, not confirmed | Free |
| Crop, compress, JPG / PNG / WebP | In the build (Code); JPG export Ran | Built, not confirmed | Free |
| 22 filters and adjustments | Offered on Free (Ran) | Built, not confirmed | Free |
| 33 themed borders and 20 line styles | Offered on Free (Ran) | Built, not confirmed | Free |
| Background, text, stickers, carousel slides | In the build (Code) | Built, not confirmed | Free |
| Batch, up to 50 photos | **Works** (Ran: 2 photos, valid ZIP) | Built, saves to the photo library, not confirmed | Free |
| Collage, 2 to 9 photos | **Works** (Ran: 1080 × 1080 JPG) | Built, not confirmed | Free |
| Video resize and trim | **Works** in Chromium (Ran: 4-second clip to 1080 × 1350 MP4) | Compiled, **never run on a phone** (Docs) | Free |
| AI Expand, Swap background, Remove object | Screen and request Ran with a stand-in answer; owner reported AI working live on 27 December, tools not recorded (Docs) | Built, not confirmed | Paid |
| Remove background | As above. Not run with the real AI as of 28 December (Docs) | Built, not confirmed | Paid |
| Upscale 2x to 4x | Code only. No record of a real result | Built, not confirmed | Paid |

**Limits worth knowing**

- An account is required before any editing. There is no watermark, and Free exports are not limited (Code, Ran).
- Input limits: photos up to 100 megapixels; video up to 500 MB on web and 1 GB on Android (Docs).
- Only 31 of the 348 sizes have been compared with the platform's official page (Ran: counted from the data). Avoid "always the correct size".
- Video opens on "Fill frame", which **cuts the edges** (Ran). That contradicts the "without cropping" message unless the person picks "No crop".
- My test MP4 had Opus sound, which some players and platforms may refuse. My test browser may lack the usual AAC encoder, so repeat this in ordinary Chrome, Safari and Firefox before promoting video.
- The model now offers real transparent output, according to Google's guide. Remove background still paints a green screen and strips it, which the notes say damages green subjects. This is a possible quality gain.

## 4. Plans and how they are enforced

| | Free | Pro | Ultimate | Max |
| --- | --- | --- | --- | --- |
| Price a month | $0 | $39.99 | $59 | $259 |
| AI edits a month | 0 | 60 | 150 | 500 |
| AI edits at once (server limit) | 0 | 2 | 4 | 8 |
| Everything else | All included | Same as Free | Same as Free | Same as Free |

There is no annual plan and no trial. AI access is the only thing a customer pays for.

**Directive compared with the app**

| Directive | App today |
| --- | --- |
| Three levels | Four; Ultimate is extra |
| Premium borders and filters locked on Free | Nothing locked |
| Max has higher export allowances | No export allowances on any plan |
| Prices not final | Prices are live on the site and in the Terms, and drafted in the Play listing |

**Enforcement**

- *In the app:* Upscale and AI edits show a star and a lock on Free, and pressing one opens a plans message (Ran).
- *On the server:* every AI call checks the plan, the monthly allowance and the at-once limit in one database transaction. The app can't write its own plan or count (Code).
- Failed edits are given back. The exception is a background removal that Google completed but the app couldn't cut out cleanly.
- Plans bought in test mode get no AI unless the account is on an approved list (Code).
- Allowances reset on the 1st of the month (UTC), not on the billing date. Someone who subscribes on the 30th gets a fresh allowance two days later.
- **If Free loses filters or borders later**, the only existing lock is by tool, inside the app. Locking individual items is new work. Because editing runs on the device, that lock could not be enforced by the server the way AI is.

## 5. AI services and cost

| Tool | Service | Cost driver |
| --- | --- | --- |
| Expand, Swap, Remove object, Remove background | `gemini-nano-banana-3` on Google Cloud | One output image, plus one input image of at most 2048 px |
| Upscale | `imagen-4.0-upscale-preview` on Vertex AI | One output image |

Everything else runs on the customer's device and adds no processing cost.

**Price per image** from [Google's developer guide](https://aistudio.google.com/learn/nano-banana-3-developer-guide), read 30 December: about $0.034 at 1K, $0.050 at 2K, $0.113 at 4K and $0.340 at 8K. A [third-party list of Vertex AI prices](https://llmgateway.io/models/gemini-nano-banana-3/google-vertex) agrees and adds about $0.0017 per input image. I use **$0.035 per edit**. Check it against a real Google Cloud bill.

**The upscale price is unknown.** I didn't find it on the Google pages I could read. The model is also a preview, so Google may change or retire it.

**Estimated money left per subscriber a month if every AI edit is used**

| | Pro | Ultimate | Max |
| --- | --- | --- | --- |
| AI cost at full use | $2.12 | $5.30 | $17.65 |
| Left after AI and web fees | $35.01 | $49.63 | $224.47 |
| Left after AI and Google Play fees | $31.87 | $44.85 | $202.50 |

Assumptions: web fees are 6.4% + $0.30, being [Stripe's standard 2.9% + $0.30 plus 3.5% for Managed Payments](https://stripe.com/managed-payments/pricing); any Stripe Billing fee is extra. Google Play is [10% service plus 5% billing](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html?m=1) for US subscriptions. Upscales, refunds, support, sign-in texts and hosting are excluded.

What this means for pricing (Inferred):

- AI cost would allow much lower prices or larger allowances. The present prices rest on positioning, not on cost.
- Producing 2K pictures would add under 2 cents an edit and may be the cheapest quality improvement available.
- The shared cap of 150 AI edits a day is about 4,500 a month. That equals 75 Pro or 9 Max customers at full use. After that, paying customers are refused until midnight UTC. A private deploy setting may already differ from the committed 150.

## 6. Analytics and attribution

| Capability | State |
| --- | --- |
| Usage statistics (PostHog, EU, only with consent) | Built, 9 events. **Off on the live site** (Ran). The key is in the newest Android build (Ran) |
| Crash reports (Sentry) | Built. **Off on the live site** (Ran). Sentry holds 96 web sessions from the last 30 days, and its only issues are setup tests and their alert (Ran) |
| Google Analytics, Meta, TikTok or Google Ads tags | None |
| Campaign links (UTM), click IDs, Android install source | None captured |
| Revenue linked to acquisition source | Not possible. The statistics ID is random and never tied to the account or payment |
| Marketing email, consent for it, referrals | None |

The nine events: `onboarding_done`, `sign_in`, `paywall_view`, `checkout_start`, `pro_active`, `photo_open`, `export_done`, `export_fail`, `ai_edit`.

**Not measured even when switched on:** visits and their source, the plan step in onboarding, presses on locked tools, Batch, Collage, Video, renewals, cancellations and refunds. Payment events exist in Stripe and RevenueCat but are not joined to anything.

**The likely cause of the outage:** a normal `npm run export:web` leaves both keys out without warning. The repository's *Web release build* workflow includes them, but last ran on 26 December; today's deployment did not come from it. Rebuilding through that workflow and deploying should restore both (Inferred).

**A policy choice comes before ad tracking.** The Privacy Policy promises no advertising trackers and no sharing for targeted advertising. Meta or TikTok pixels, conversion uploads and most retargeting would break that promise. Capturing campaign links ourselves would likely fit with a small policy update.

## 7. Website and conversion

- **Path to the first edit:** three slides, a plan choice, sign-in, Home, then a photo. Prices of $39.99 to $259 appear before the visitor has tried anything (Ran). I expect this to cost sign-ups, but there is no data yet to prove it.
- **No marketing page.** The home address goes straight to onboarding. The downloaded page has a title and description but no readable text, so search engines must run the app to see anything (Ran).
- **Search basics are missing.** `/robots.txt`, `/sitemap.xml` and `/pricing` all return the app page instead of a real file or a "not found" (Ran). There is no preview image for shared links (Ran).
- **Weight.** About 3.3 MB downloads before the first slide, 2.5 MB of it the drawing engine. First content took 2.8 seconds in one desktop visit (Ran, one sample).

**Wording that doesn't match the product**

| Where | Says | Reality |
| --- | --- | --- |
| Sign-in screen | "keeps your plan and saved styles in sync" | The plan syncs. There are no saved styles |
| Plans | "Run 2 / 4 / 8 AI edits at the same time" | The editor runs one at a time |
| Play listing draft | "Video: trim and resize for any platform" | Never run on an Android phone |

## 8. Security and trust

**Sound (Code):** closed database rules, plans written only by the server, signed Stripe webhooks, checkout return addresses restricted to our sites, secrets kept out of the repository, no photo storage, personal details removed from crash reports, and account deletion that also cancels web subscriptions.

**To address**

| Item | Priority |
| --- | --- |
| Firebase App Check is not in place (already on the roadmap). It should come before paid traffic | High |
| The repository is public. Anything saved here, including future pricing and campaign plans, can be read by competitors | High |
| Android builds use a debug signing key; no Play release build has ever been run (Ran, from build history) | High, blocks launch |
| 14 known issues in app packages (7 high, 7 moderate); 0 in the server packages (Ran). I did not trace whether they are reachable | Medium |
| No content security policy or framing protection on the site (Ran) | Medium |
| Terms and Privacy not yet reviewed by a lawyer (Docs) | Medium |

## 9. What marketing may say today

**Safe on web:** resize photos to hundreds of preset sizes, fit a whole photo without cropping, batch up to 50, make collages, 22 filters, no watermark, ordinary editing stays on your device, free plan with an account.

**Hold until tested:** any Android claim, Android video, Upscale, Remove background quality, AI resolution, several AI edits at once.

**Don't say:** syncs your projects or styles, unlimited AI, works without an account, available on iPhone, officially verified sizes.

## 10. Recommended order of work

These need code, deployment or owner access, so none were done here.

1. Redeploy the website from the *Web release build* workflow, so visitors and errors are measured.
2. Decide between three and four plans before live prices are created in Stripe and Google Play. Changing them is easier while nobody has paid.
3. Run each AI tool on real phone photos and record the output size. Request 2K if the 1K default is confirmed.
4. Fix or remove the at-once claim and the "saved styles" line.
5. Try the current Android build on a real phone, video included.
6. Set up the Play signing key, RevenueCat and live Stripe.
7. Add App Check and set the daily AI cap from expected customer numbers.
8. Add campaign-source capture and the missing events, then a real landing page, robots file and sitemap.

## 11. What I could not check

- The live site while signed in, real AI output, live checkout, or which server functions are deployed.
- Anything on an Android phone; Safari or Firefox.
- Actual Google Cloud, Stripe, RevenueCat, Play Console or PostHog data.
- Whether AI edits can overlap by leaving the editor and opening another photo.
