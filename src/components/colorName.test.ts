/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BORDER_COLORS, BRAND_GRADIENT } from '../constants/presets.ts';
import { Colors } from '../constants/theme.ts';
import { colorName, isLightColor } from './colorName.ts';

/** Every hex in the TEXT_COLORS list, read from the source (fonts.ts pulls in font files, so it can't be imported here). */
const textColors = (readFileSync(fileURLToPath(new URL('../features/editor/fonts.ts', import.meta.url)), 'utf8').match(/TEXT_COLORS = \[([\s\S]*?)\]/)?.[1] ?? '')
  .match(/#[0-9A-Fa-f]{6}/g) ?? [];

test('Every swatch in the app has a name, not just its hex', () => {
  const all = [...textColors, ...BORDER_COLORS, ...BRAND_GRADIENT, Colors.ink, Colors.panel, Colors.cream, Colors.ember, Colors.emberHot, Colors.rust, Colors.tide, Colors.glow, '#FFFFFF'];
  assert.ok(textColors.length >= 12, 'TEXT_COLORS was not read');
  for (const c of all) assert.ok(!colorName(c).startsWith('#'), `${c} has no name`);
});

test('Names ignore case, and an unknown colour falls back to its hex', () => {
  assert.equal(colorName('#ffffff'), 'White');
  assert.equal(colorName('#FFFFFF'), 'White');
  assert.equal(colorName('#123456'), '#123456');
});

test('Light swatches get a dark check mark and dark ones a light one', () => {
  assert.equal(isLightColor('#FFFFFF'), true);
  assert.equal(isLightColor('#F2D45C'), true);
  assert.equal(isLightColor('#141E25'), false);
  assert.equal(isLightColor('#2F7DE1'), false);
});

/** hue in degrees, saturation 0 to 1 */
function hueOf(hex: string): { h: number; s: number } {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) h = (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h: (h + 360) % 360, s: mx === 0 ? 0 : d / mx };
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

test('No purple, violet or indigo hex anywhere in src (hue 245 to 320 degrees)', () => {
  const bad: string[] = [];
  for (const file of sourceFiles(fileURLToPath(new URL('../', import.meta.url)))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/#[0-9A-Fa-f]{6}\b/g)) {
      const { h, s } = hueOf(m[0]);
      if (h >= 245 && h <= 320 && s > 0.1) bad.push(`${file}: ${m[0]} (hue ${Math.round(h)})`);
    }
  }
  assert.deepEqual(bad, []);
});
