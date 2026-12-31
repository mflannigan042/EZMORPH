/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { PAGE_META, PUBLIC_PATHS, SITE_META, pageMeta } from './pageMeta.ts';
import { Colors } from '../constants/theme.ts';
import { pageHtml, robotsTxt, sitemapXml } from './seoHtml.ts';

// What Expo exports today (the parts pageHtml reads).
const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
    <title>EZMorph</title>
  </head>
  <body><div id="root"></div></body>
</html>`;

const root = new URL('../../', import.meta.url);

test('the four public pages each have a title and a description', () => {
  assert.deepEqual([...PUBLIC_PATHS].sort(), ['/delete-account', '/privacy', '/support', '/terms']);
  for (const path of PUBLIC_PATHS) {
    assert.ok(existsSync(new URL(`src/app/${path.slice(1)}.tsx`, root)), `${path} has a route file`);
    const { title, description } = pageMeta(path);
    assert.ok(title.length > 0 && title.length <= 60, `${path} title is ${title.length} characters`);
    assert.ok(description.length >= 50 && description.length <= 160, `${path} description is ${description.length} characters`);
  }
});

test('no two pages share a title or a description', () => {
  const all = [SITE_META, ...Object.values(PAGE_META)];
  assert.equal(new Set(all.map((m) => m.title)).size, all.length);
  assert.equal(new Set(all.map((m) => m.description)).size, all.length);
});

test('an unknown path falls back to the site text', () => {
  assert.equal(pageMeta('/nope').title, SITE_META.title);
});

test('each public page gets its own title, description, canonical link and share tags', () => {
  for (const path of PUBLIC_PATHS) {
    const html = pageHtml(TEMPLATE, path);
    const { title, description } = pageMeta(path);
    assert.ok(html.includes(`<title>${title}</title>`));
    assert.ok(!html.includes('<title>EZMorph</title>'));
    assert.ok(html.includes(`<meta data-rh="true" name="description" content="${description}" />`));
    assert.ok(html.includes(`<link data-rh="true" rel="canonical" href="https://ezmorph.app${path}" />`));
    assert.ok(html.includes(`<meta data-rh="true" property="og:title" content="${title}" />`));
  }
});

test('the home page gets the site text, the manifest, the reduced-motion rule and valid JSON-LD', () => {
  const html = pageHtml(TEMPLATE, null);
  assert.ok(html.includes(`<title>${SITE_META.title}</title>`));
  assert.ok(html.includes('<link rel="manifest" href="/manifest.webmanifest" />'));
  assert.ok(html.includes('prefers-reduced-motion: reduce'));
  assert.ok(html.includes(':focus-visible'));
  const json = /<script type="application\/ld\+json">(.*)<\/script>/.exec(html)?.[1];
  assert.ok(json, 'has JSON-LD');
  const data = JSON.parse(json);
  assert.equal(data['@type'], 'SoftwareApplication');
  assert.equal(data.name, 'EZMorph');
  // Nothing invented: no ratings or review counts.
  assert.ok(!('aggregateRating' in data));
});

test('every page is dark before the app loads', () => {
  for (const path of [null, ...PUBLIC_PATHS]) assert.ok(pageHtml(TEMPLATE, path).includes(`html, body { background-color: ${Colors.ink}; }`));
});

test('robots.txt lets crawlers in and points to a sitemap of the pages anyone can open', () => {
  assert.match(robotsTxt(), /^User-agent: \*\nAllow: \/\n/);
  assert.ok(robotsTxt().includes('Sitemap: https://ezmorph.app/sitemap.xml'));
  const found = [...sitemapXml().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(found, ['https://ezmorph.app/', ...PUBLIC_PATHS.map((p) => `https://ezmorph.app${p}`)]);
});

test('a viewport that blocks pinch zoom stops the export', () => {
  for (const bad of ['maximum-scale=1', 'user-scalable=no', 'user-scalable=0']) {
    const template = TEMPLATE.replace('shrink-to-fit=no', bad);
    assert.throws(() => pageHtml(template, null), /pinch zoom/);
  }
  assert.throws(() => pageHtml(TEMPLATE.replace(/<meta name="viewport"[^>]*>/, ''), null), /viewport/);
});

test('a template that changed shape stops the export instead of shipping the wrong tags', () => {
  assert.throws(() => pageHtml(TEMPLATE.replace('<title>EZMorph</title>', '<title>Other</title>'), null), /expects/);
});

test('the web manifest is valid and its icons exist at the sizes it claims', () => {
  const manifest = JSON.parse(readFileSync(new URL('public/manifest.webmanifest', root), 'utf8'));
  assert.equal(manifest.name, 'EZMorph');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  const sizes = new Set<string>();
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(`public${icon.src}`, root));
    // A PNG stores its width and height as two 32-bit numbers at byte 16.
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
    sizes.add(icon.sizes);
  }
  assert.ok(sizes.has('192x192') && sizes.has('512x512'), 'has the 192 and 512 icons installability needs');
});
