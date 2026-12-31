import { SITE_URL } from '../constants/legal.ts';
import { Colors } from '../constants/theme.ts';
import { PUBLIC_PATHS, SITE_META, pageMeta } from './pageMeta.ts';

/**
 * Turns the exported web page (`dist/index.html`) into the copy served for one URL: the right title,
 * description, canonical link and share tags, plus the manifest, icons, reduced-motion rule and
 * structured data. Used by `scripts/seo-pages.mjs` after `expo export`, because the app is a
 * single-page app (`web.output: single`), where Expo Router's `+html.tsx` is not applied.
 *
 * Zoom: never add `maximum-scale` or `user-scalable=no` to the viewport. Pinch zoom must stay on
 * (WCAG 1.4.4); a test fails if the exported page turns it off.
 */
const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: SITE_META.name,
  url: SITE_URL,
  description: SITE_META.description,
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web',
};

/** The page is dark from its first paint, before any script has loaded, instead of flashing white. */
export const FIRST_PAINT_CSS = `html, body { background-color: ${Colors.ink}; }`;

/** Lets search engines read the whole site and tells them where the list of pages is. */
export const robotsTxt = (): string => `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;

/** The pages anyone can open signed out: the home page and the public pages. */
export function sitemapXml(): string {
  const urls = ['/', ...PUBLIC_PATHS].map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`);
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n');
}

/** Animations and transitions stop for people who ask their device for less motion (WCAG 2.3.3). */
export const REDUCED_MOTION_CSS = `@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;

/**
 * A visible keyboard focus ring. The browser's default ring is near-black, which disappears on the dark
 * background (WCAG 2.4.7, 1.4.11). The color is `Colors.emberHot`, 9:1 on the page background.
 */
export const FOCUS_CSS = ':focus-visible { outline: 2px solid #C4D0DC !important; outline-offset: 2px !important; }';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `path` is "/terms" and so on for a public page, or null for the home page and the app. */
export function pageHtml(template: string, path: string | null): string {
  const meta = path ? pageMeta(path) : SITE_META;
  const url = path ? `${SITE_URL}${path}` : SITE_URL;
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);

  if (!template.includes('<title>EZMorph</title>') || !template.includes('</head>'))
    throw new Error('dist/index.html no longer has the shape seo-pages.mjs expects (<title>EZMorph</title> and </head>).');

  const viewport = /<meta[^>]*name="viewport"[^>]*>/.exec(template)?.[0] ?? '';
  if (!viewport) throw new Error('dist/index.html has no viewport meta tag.');
  if (/maximum-scale|user-scalable\s*=\s*(no|0)/i.test(viewport))
    throw new Error(`The viewport must allow pinch zoom (WCAG 1.4.4), but it is: ${viewport}`);

  // data-rh="true" is how the in-app <Head> (react-helmet) recognises tags it may replace, so opening a
  // page inside the app swaps these instead of adding a second copy.
  const tags = [
    `<meta data-rh="true" name="description" content="${description}" />`,
    `<link data-rh="true" rel="canonical" href="${url}" />`,
    `<link rel="manifest" href="/manifest.webmanifest" />`,
    `<link rel="apple-touch-icon" href="/icons/icon-192.png" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_META.name)}" />`,
    `<meta data-rh="true" property="og:title" content="${title}" />`,
    `<meta data-rh="true" property="og:description" content="${description}" />`,
    `<meta data-rh="true" property="og:url" content="${url}" />`,
    `<style id="first-paint">${FIRST_PAINT_CSS}</style>`,
    `<style id="a11y">${FOCUS_CSS}\n${REDUCED_MOTION_CSS}</style>`,
    // "<" is escaped so no text can close the script tag early.
    `<script type="application/ld+json">${JSON.stringify(STRUCTURED_DATA).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');

  return template
    .replace('<title>EZMorph</title>', `<title>${title}</title>`)
    .replace('</head>', `    ${tags}\n  </head>`);
}
