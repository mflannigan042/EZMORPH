# EZMorph

Expo (SDK 58) photo editor for iPhone, Android and web. This repository is public.

- Read `CLAUDE.md` for product rules and code layout, and `AGENTS.md` for Expo rules.
- Before every commit: `npm run typecheck`, `npx expo lint`, `npm test`; when `functions/` changes, also `npm --prefix functions run build` and `npm --prefix functions test`.
- Work on a branch and open a pull request. Merge only when checks pass and the work is not a draft or marked untested.
- Never commit secrets, `.env` files, temporary sign-in or Pro overrides, or personal data.
