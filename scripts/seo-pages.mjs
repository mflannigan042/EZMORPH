// Run after `expo export --platform web`. Writes the site-wide tags into dist/index.html and one copy
// per public page (dist/terms.html and so on) with that page's own title and description. Firebase
// Hosting serves them at /terms, /privacy, /support and /delete-account (`cleanUrls` in firebase.json),
// so crawlers and link previews that don't run JavaScript still see the right text.
// Also writes robots.txt and sitemap.xml.
// Needs Node 22.18 or newer (it imports TypeScript directly).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PUBLIC_PATHS } from '../src/content/pageMeta.ts';
import { pageHtml, robotsTxt, sitemapXml } from '../src/content/seoHtml.ts';

const dist = join(import.meta.dirname, '..', 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');

writeFileSync(join(dist, 'index.html'), pageHtml(template, null));
for (const path of PUBLIC_PATHS) writeFileSync(join(dist, `${path.slice(1)}.html`), pageHtml(template, path));
writeFileSync(join(dist, 'robots.txt'), robotsTxt());
writeFileSync(join(dist, 'sitemap.xml'), sitemapXml());
console.log(`robots.txt, sitemap.xml and SEO tags written for / and ${PUBLIC_PATHS.join(', ')}`);
