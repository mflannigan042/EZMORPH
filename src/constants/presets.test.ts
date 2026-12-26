/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ALL_SIZES,
  CUSTOM_MAX,
  CUSTOM_MIN,
  SIZE_CATEGORIES,
  MAIN_PLATFORMS,
  OTHER_PLATFORMS,
  SIZE_GROUPS,
  categoryOf,
  describeCheck,
  ratioLabel,
  searchSizes,
  sizesIn,
  sourceHost,
} from './presets.ts';

test('ids are unique', () => {
  assert.equal(new Set(ALL_SIZES.map((p) => p.id)).size, ALL_SIZES.length);
});

test('every size is a whole number of pixels inside the custom-size limits', () => {
  for (const p of ALL_SIZES) {
    for (const v of [p.width, p.height]) {
      assert.ok(Number.isInteger(v) && v >= CUSTOM_MIN && v <= CUSTOM_MAX, `${p.id} has ${v}`);
    }
  }
});

test('every group lists at least one size', () => {
  for (const g of SIZE_GROUPS) assert.ok(sizesIn(g).length > 0, g);
});

test('nothing claims to be checked without a date', () => {
  for (const p of ALL_SIZES) {
    if (p.checked !== undefined) assert.match(p.checked, /^\d{4}-\d\d-\d\d$/, p.id);
  }
});

test('new sizes name where to re-check them', () => {
  for (const p of ALL_SIZES.filter((x) => !x.popular)) assert.ok(p.source?.startsWith('https://'), p.id);
});

test('the original quick-pick row is unchanged at 16 sizes', () => {
  assert.equal(sizesIn('Popular').length, 16);
});

test('a checked size points at a specific help page, not a site root', () => {
  const checked = ALL_SIZES.filter((p) => p.checked);
  assert.ok(checked.length > 0);
  for (const p of checked) {
    assert.ok(p.source?.startsWith('https://'), p.id);
    assert.ok(new URL(p.source ?? '').pathname.length > 1, `${p.id} source is only a site root`);
  }
});

test('a safe-zone note needs a source to back it', () => {
  for (const p of ALL_SIZES.filter((x) => x.safeZone)) {
    assert.ok(p.source && p.checked, p.id);
    assert.ok((p.safeZone ?? '').length > 10, p.id);
  }
});

test('a file-type note and a file-size limit only appear on sizes with a help page behind them', () => {
  for (const p of ALL_SIZES.filter((x) => x.formatNote)) {
    assert.ok(p.source?.startsWith('https://'), p.id);
    assert.ok((p.formatNote ?? '').length > 20 && (p.formatNote ?? '').endsWith('.'), p.id);
  }
  for (const p of ALL_SIZES.filter((x) => x.maxKB)) {
    assert.ok(p.checked, `${p.id} has a file-size limit but no check date`);
  }
});

test('sizes compared on 19 December 2026 are still in the picker and keep their ids', () => {
  const byId = new Map(ALL_SIZES.map((p) => [p.id, p]));
  for (const id of ['ig-grid', 'twitch-banner', 'amazon', 'etsy', 'etsy-icon', 'etsy-banner', 'ebay', 'walmart', 'google-play-app-icon', 'etsy-mini-banner']) {
    assert.ok(byId.get(id)?.checked, id);
  }
  // Etsy's help page: big shop banner 1600 x 400, mini banner 1600 x 213, listing photos at least 2000 px.
  assert.deepEqual([byId.get('etsy-banner')?.width, byId.get('etsy-banner')?.height], [1600, 400]);
  assert.deepEqual([byId.get('etsy-mini-banner')?.width, byId.get('etsy-mini-banner')?.height], [1600, 213]);
  assert.ok((byId.get('etsy')?.width ?? 0) >= 2000 && (byId.get('etsy')?.height ?? 0) >= 2000);
});

test('Snapchat has a preset in its own tab', () => {
  const snap = sizesIn('Snapchat');
  assert.ok(snap.length >= 1);
  assert.ok(snap.every((p) => p.source?.startsWith('https://')));
});

test('describeCheck says whether a size was compared', () => {
  assert.equal(describeCheck({ source: undefined, checked: undefined }), null);
  assert.equal(
    describeCheck({ source: 'https://www.example.com/help/a', checked: '2026-12-18' }),
    'Compared with example.com on 2026-12-18.',
  );
  assert.match(describeCheck({ source: 'https://help.x.com' }) ?? '', /^Not yet compared with help\.x\.com/);
  assert.equal(sourceHost('http://nope'), null);
});

test('the library is bigger than 300 sizes across 80 or more destinations', () => {
  assert.ok(ALL_SIZES.length >= 300, `only ${ALL_SIZES.length} sizes`);
  assert.ok(SIZE_GROUPS.filter((g) => g !== 'Popular').length >= 80);
});

test('every size belongs to a destination that a category lists', () => {
  const listed = new Set(SIZE_GROUPS);
  for (const p of ALL_SIZES) assert.ok(listed.has(p.group), `${p.id} is in "${p.group}", which no category lists`);
});

test('a destination appears in one category only', () => {
  const seen = new Set<string>();
  for (const g of SIZE_CATEGORIES.flatMap((c) => c.groups)) {
    assert.ok(!seen.has(g), `${g} is listed twice`);
    seen.add(g);
  }
  assert.equal(categoryOf('Steam')?.id, 'games');
  assert.equal(categoryOf('Nowhere'), null);
});

test('every destination the brief names is in the picker', () => {
  const named = [
    'Instagram', 'YouTube', 'TikTok', 'Facebook', 'LinkedIn', 'Pinterest', 'Shopify', 'Snapchat', 'Threads', 'Twitch', 'Discord',
    'Reddit', 'Zoom', 'Etsy', 'Behance', 'Slack', 'Microsoft Teams', 'Canva', 'Steam', 'WhatsApp', 'X',
  ];
  for (const g of named) assert.ok(sizesIn(g).length > 0, `${g} has no sizes`);
});

test('the sizes quoted in the product brief are present with their exact pixels', () => {
  const has = (group: string, w: number, h: number) => sizesIn(group).some((p) => p.width === w && p.height === h);
  assert.ok(has('Instagram', 1080, 1350)); // portrait post
  assert.ok(has('Instagram', 1080, 1920)); // story
  assert.ok(has('YouTube', 3840, 2160)); // thumbnail 4K
  assert.ok(has('TikTok', 1080, 1920)); // story
  assert.ok(has('Facebook', 851, 315)); // cover
  assert.ok(has('LinkedIn', 1200, 627)); // post
  assert.ok(has('Pinterest', 1000, 1500)); // pin
  assert.ok(has('Shopify', 2048, 2048)); // product image
});

test('search finds a destination, a format, pixels and a ratio', () => {
  assert.ok(searchSizes('steam').every((p) => p.group === 'Steam'));
  assert.ok(searchSizes('thumbnail').some((p) => p.id === 'youtube'));
  assert.ok(searchSizes('1080x1350').every((p) => p.width === 1080 && p.height === 1350));
  assert.ok(searchSizes('1080 × 1350').length > 0);
  assert.ok(searchSizes('9:16').every((p) => ratioLabel(p.width, p.height) === '9:16'));
  assert.ok(searchSizes('Vrbo').some((p) => p.group === 'Airbnb'), 'aliases find a destination');
  assert.deepEqual(searchSizes('   '), []);
  assert.deepEqual(searchSizes('zzzzqqq'), []);
  assert.ok(searchSizes('story').length <= 60);
});

test('ratioLabel reduces and falls back to a decimal', () => {
  assert.equal(ratioLabel(1080, 1350), '4:5');
  assert.equal(ratioLabel(1920, 1080), '16:9');
  assert.equal(ratioLabel(1200, 628), '1.91:1');
  assert.equal(ratioLabel(500, 1000), '1:2');
});

test('Fit to offers the main platforms first and every other destination behind More', () => {
  const main = MAIN_PLATFORMS.map((p) => p.group);
  assert.deepEqual(main, ['Facebook', 'Instagram', 'X', 'Snapchat', 'Pinterest', 'TikTok', 'Threads', 'YouTube']);
  for (const g of main) assert.ok(sizesIn(g).length > 0, g);
  const rest = OTHER_PLATFORMS.flatMap((c) => c.groups);
  assert.deepEqual([...main, ...rest, 'Popular'].sort(), [...SIZE_GROUPS].sort());
});
