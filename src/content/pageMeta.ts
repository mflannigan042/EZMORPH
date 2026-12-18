/**
 * Title and description for the site and its public pages. Plain data with no imports, because the
 * export step (`scripts/seo-pages.mjs`) reads it in Node as well as the app.
 */
export type PageMeta = { title: string; description: string };

export const SITE_META = {
  name: 'EZMorph',
  title: 'EZMorph: Easy Editing. Extraordinary Results.',
  description: 'Resize photos to the exact size for Instagram, YouTube, X and more, then add borders, color looks and AI edits. Works in your browser.',
};

export const PAGE_META = {
  '/terms': {
    title: 'Terms of Service | EZMorph',
    description: 'The rules for using EZMorph: Pro plans and the free trial, billing and refunds, AI edits, your photos and content, and how to contact us.',
  },
  '/privacy': {
    title: 'Privacy Policy | EZMorph',
    description: 'What EZMorph collects, how photos are handled (editing stays on your device; AI edits send a photo only for that edit), and your choices.',
  },
  '/support': {
    title: 'Help and Support | EZMorph',
    description: 'Answers about canceling, the 3-day free trial, a purchase that isn\'t unlocked, refunds and deleting your account, plus how to email EZMorph.',
  },
  '/delete-account': {
    title: 'Delete Your Account | EZMorph',
    description: 'How to permanently delete your EZMorph account, what is removed, and how to cancel a store subscription.',
  },
} as const satisfies Record<string, PageMeta>;

/** The paths of the public pages that have their own title and description. */
export const PUBLIC_PATHS = Object.keys(PAGE_META) as (keyof typeof PAGE_META)[];

/** The title and description for a public page path such as "/terms"; the site's own for anything else. */
export function pageMeta(path: string): PageMeta {
  return (PAGE_META as Record<string, PageMeta>)[path] ?? SITE_META;
}
