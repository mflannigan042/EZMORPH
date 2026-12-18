# EZMorph product requirements

**This is the main PRD for EZMorph.** Written on 14 December 2026 from `CLAUDE.md`, the README and the code, and kept up to date since. It records decisions already made. Where it disagrees with `CLAUDE.md`, `CLAUDE.md` wins and this file gets fixed.

The competitor research behind it (Instasize teardown, reviews, weaknesses, Play Store launch plan) is in [`teardown/PRD.md`](teardown/PRD.md). That file is research, not requirements: it was first written for a different prototype, so it does not override this one.

## Overview

EZMorph fits a photo to a social feed without cropping it, then styles it with borders, filters, text, stickers and AI tools. One Expo codebase builds the web, Android and iPhone apps.

Slogan: "Easy Editing. Extraordinary Results." US only, English.

## Goals

- Release 1: the web app and the Android app on Google Play, with the AI tools in it.
- Release 2: the iPhone app and Sign in with Apple, once the Apple Developer account is paid for.
- Every user is a paying or trialing user. There is no free tier and no guest mode.
- Ordinary editing stays on the device.

## User flow

Onboarding, sign-in, paywall, editor.

## Plans

| Plan | Price | Trial | AI edits a month |
| --- | --- | --- | --- |
| Monthly | $9.99 | 3 days | 60 |
| Yearly | $80 | none | 60 |
| Lifetime | $150 once | none | 30 |

Any trial gets 5 AI edits. Edits reset on the 1st (UTC) and a failed edit is given back. There is one entitlement, `pro`. The app checks the entitlement, never a product ID.

## What's built and what's left

Status on 17 December 2026. "Built" means the code exists; it doesn't mean it has been tested on a phone or deployed.

| Story | State | Left for release 1 |
| --- | --- | --- |
| As a user I can size a photo for a platform without cropping (56 sizes in 12 tabs, and custom) | Built, not yet driven in a browser | Browser and device test. None of the 40 newer sizes is marked `checked` against its platform's help page |
| As a user I can export a JPG under a file-size limit (100 KB, 200 KB, 500 KB, 1 MB) | Built, unit-tested, not yet driven in a browser | Browser and device test |
| As a user I can add borders, looks, adjustments, text and stickers, with undo | Built, tried on web | Device test |
| As a user I can split a picture into a 2–10 slide carousel | Built, tried on web | Device test |
| As a user I can come back to a saved project | Built, tried on web | Device test |
| As a user I can export or share a full-size JPG | Built | Device test |
| As a user I can use AI Expand, background swap and object removal | Built, not tested with a live key | `GEMINI_API_KEY`, deploy, live test |
| As a web user I can buy a plan and manage it | Built, tested in Stripe test mode | Deploy, then live mode |
| As an Android user I can buy a plan | Stub that unlocks Pro without charging | RevenueCat and Google Play Billing |
| As a user I can delete my account | Built | Deploy |
| As a visitor I can read Terms, Privacy and Support | Built | Lawyer review |

## Functional requirements

- FR-1: The editor, projects and settings screens open only for a signed-in user with `pro`.
- FR-2: `/terms`, `/privacy`, `/support` and `/delete-account` open signed out.
- FR-3: Web Pro access is read from Firestore `entitlements/{uid}`, which only Cloud Functions write.
- FR-4: Android purchases must write the same `entitlements/{uid}` fields (`pro`, `plan`, `status`), because the AI function reads them.
- FR-5: AI allowances are counted on the server in `aiUsage/{uid}`.
- FR-6: An AI result opens as a new project so the original stays.
- FR-7: A photo sent for an AI edit is not stored after the result returns.
- FR-8: Release 1 sign-in is Google, email and phone. Release 2 adds Apple.

## Non-goals

- A free tier or guest mode.
- Markets outside the US, or other languages.
- Ad trackers or selling data.
- Anything in release 1 that needs an Apple Developer account.
- Copying another app's names, screens, text or art.

## Success measures

Not set yet. Decide before launch (see Open questions).

## Open questions

- What numbers would count as a good launch (trial starts, trial-to-paid, refunds)?
- The brand board says "Create, Transform, Inspire" and "More than editing. A new way to create." The app uses "Easy Editing. Extraordinary Results." Is the board's wording for marketing, or out of date?
- Is `gemini-nano-banana-3` the right image model name? Only a live AI edit will tell.

## Code cleanup checkpoints

| Checkpoint | Trigger | Scope | Run by |
| --- | --- | --- | --- |
| Per feature | After a feature works | Diff of the changed files | Claude |
| Pull request | Before every pull request | Diff, then tests | Claude |
| Periodic | Every 10 commits or weekly | Whole tree | Claude |
| Launch | Before launch and after the first deploy fix | Whole tree, lint, typecheck, tests, build | Claude, with a human reading auth and payment changes |
| After generation | After a large generated change or SDK upgrade | Whole tree | Claude |

Each run keeps behavior the same and runs the tests before and after.
