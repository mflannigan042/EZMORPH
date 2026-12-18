# Original modules, endpoints and storage (appendix to PRD sections 9 and 10)

Module ids are Turbopack ids. File names are the chunk file names under `/_next/static/immutable/chunks/`. All **Observed** unless marked.

## First-party modules read

| Module | Chunk | Role | Notes |
|---|---|---|---|
| 93346 | `00cgvv…` | compositor and export | `toBlob` JPEG 0.92, PNG if transparent; blur via `ctx.filter` with downsample fallback |
| 335914 | `00cgvv…` | cut-out geometry | `cutoutBounds` |
| 948430 | `00cgvv…` | fill maths | 85% default product fill |
| 368564 | `00cgvv…` | shadow engine | soft, hard, floating; 800 px alpha mask |
| 3008 | `00cgvv…` | marketplace table + size loop | 28 marketplaces; quality -8 per step, floor 40 |
| 265246 | `39z_lun…` | editor formats and layer model | layers: image, text, sticker, logo, background, shadow |
| 508136 | `39z_lun…` | backdrop looks | 27 looks in 4 categories |
| 407243 | `39z_lun…` | home uploader | dropzone, HEIC, blob URL hand-off |
| 695060 | `39z_lun…` | recent sessions strip | IntersectionObserver analytics |
| 373812 | `39z_lun…` | seller home | first 29,800 chars read |
| 929204, 113695, 523524, 666566, 441720, 188106 | `309tf…` | paywall, plans, pending checkout | reasons `daily_limit`, `not_enough_left`, `premium_model`, `wall`, `first_result`, `welcome` |
| 388486, 184896 | `1_au3hm…` | iOS attribution and A/B | flag `paid-ios-direct-download` |
| 672482 | `1d6865…` | AI referral tracking | cookie after consent |
| 802514 | `0o--9lu…` | IndexedDB pending requests, quick prompts | |
| 546038 | `105c3ae…` | app-download modal | 3 variants; focus trap |
| 126060 | `105c3ae…` | AI chat / upload input | typed placeholder 40 ms/char |
| 849470 | `2ks40m4v8…` | tool catalogue | 27 tools, 5 groups |

## Libraries identified, not read

React DOM 19; Next.js app router runtime; PostHog (about 295 KB in two chunks); Radix UI; react-dropzone (file-selector); react-compare-slider; Better Auth client; Lucide; Font Awesome 6 Pro icon data; tailwind-merge (module 733209); HEIC/PDF decoder bundle (1.35 MB, `0bqiksk3gq7fy.js`); locale dictionaries (13 languages).

## API paths seen in code

`/api/account/pro-welcome`, `/api/account/ui-locale`, `/api/account/usage`, `/api/auth/app-session`, `/api/better-auth/*`, `/api/brand-kit`, `/api/checkout`, `/api/consent-region`, `/api/library/active-jobs`, `/api/library/items`, `/api/measure`, `/api/plans`, `/api/seller-templates`. Methods and payloads: not visible from the client.

## Client storage

| Store | Key | Purpose |
|---|---|---|
| localStorage | `is_consent_choice`, `is_consent_region`, `mc-v3-session`, `is_recent_sessions_hint` | consent and session hints |
| sessionStorage | `is:pending-checkout` | pending plan, 30-minute expiry |
| IndexedDB | `llm-redirect-db` / `pending-requests` | queued AI requests for app hand-off |
| cookie | referral source | consent-gated |

## Terms of use, summarised (Observed from the terms page capture)

Auto-renewing subscriptions; web payments through Stripe; trial up to 3 days with a card; payments non-refundable except at the company's discretion; binding arbitration under AAA and Utah courts; under-18s need parental consent; company is Instasize, Inc., Miami, Florida. EZMorph's own terms will be written in plain English: how to cancel, refund rules that follow the store's, no arbitration clause unless counsel advises it, and a statement that free-tool photos stay on the device. Legal text needs a lawyer's read before launch; this repo does not provide legal advice.
