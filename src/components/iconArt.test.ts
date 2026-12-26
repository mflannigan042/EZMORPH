/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ICON_ART, iconSvg, type IconName } from './iconArt.ts';

test('every icon is a different, complete drawing in plain ASCII', () => {
  const names = Object.keys(ICON_ART) as IconName[];
  const drawings = names.map((n) => iconSvg(n, '#111111', '#222222'));
  assert.equal(new Set(drawings).size, names.length);
  for (const svg of drawings) {
    assert.match(svg, /^<svg [^>]+>(<(path|rect|circle) [^<>]*\/>)+<\/svg>$/);
    assert.match(svg, /^[\x20-\x7e]+$/, 'ASCII only, so it can be base64 encoded');
  }
});
