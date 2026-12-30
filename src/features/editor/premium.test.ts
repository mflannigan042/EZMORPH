/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TIERS } from '../../constants/plans.ts';
import { ART_FRAMES } from '../art/artFrames.ts';
import { GARLAND } from '../art/artIds.ts';
import { FRAME_STYLES } from './frames.ts';
import { LOOKS, LOOK_CATEGORIES, looksIn } from './looks.ts';
import { isPremiumBorder, isPremiumLook, premiumMessage } from './premium.ts';
import { THEMED_FRAMES } from './themedFrames.ts';

const looks = LOOKS.filter((l) => l.id !== 'original');
const themed = [GARLAND, ...ART_FRAMES, ...THEMED_FRAMES];

test('Free has 10 of the 22 filters, and at least one from every family', () => {
  assert.equal(looks.length, 22);
  assert.equal(looks.filter((l) => !isPremiumLook(l.id)).length, 10);
  for (const c of LOOK_CATEGORIES) assert.ok(looksIn(c).some((l) => !isPremiumLook(l.id)), c);
  assert.equal(isPremiumLook('original'), false);
});

test('Free has 8 of the 33 themed borders and every line border', () => {
  assert.equal(themed.length, 33);
  assert.equal(themed.filter((f) => !isPremiumBorder(f.id)).length, 8);
  assert.equal(FRAME_STYLES.filter((f) => isPremiumBorder(f.id)).length, 0);
  assert.equal(isPremiumBorder('none'), false);
});

test('an old filter kept for saved projects is not called premium', () => {
  assert.equal(isPremiumLook('some-old-look'), false);
});

test('the plans screen and the message count the same filters, borders and photos', () => {
  assert.match(TIERS.free.perks.join(' '), /10 filters, every line border and 8 themed borders/);
  assert.match(TIERS.pro.perks.join(' '), /All 22 filters and all 33 themed borders/);
  for (const item of ['ai', 'upscale', 'filter', 'border'] as const) {
    const { title, body } = premiumMessage(item);
    assert.match(title, /needs? a paid plan$/);
    assert.match(body, /all 22 filters, all 33 themed borders/, item);
    assert.match(body, /up to 50 photos/, item);
    assert.match(body, /\$12\.99 a month/, item);
  }
});
