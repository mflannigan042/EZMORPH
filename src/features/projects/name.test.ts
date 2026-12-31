import assert from 'node:assert/strict';
import { test } from 'node:test';

import { madeFrom, nameFromFile, projectTitle } from './name.ts';

test('a photo is named by its file, without folder or extension', () => {
  assert.equal(nameFromFile('Beach day.JPG'), 'Beach day');
  assert.equal(nameFromFile('/data/cache/IMG_2041.heic'), 'IMG_2041');
  assert.equal(nameFromFile('C:\\photos\\cat.png'), 'cat');
  assert.equal(nameFromFile('v1.2 final.webp'), 'v1.2 final');
  assert.equal(nameFromFile(`${'a'.repeat(200)}.jpg`)?.length, 60);
});

test('a file name that says nothing gives no name', () => {
  for (const f of [undefined, null, '', '.jpg', 'image.png', 'blob', '3F2504E0-4F89-11D3-9A0C-0305E82C3301.jpg']) assert.equal(nameFromFile(f), undefined);
});

test('a photo made from another keeps its name and says how, once', () => {
  assert.equal(madeFrom('Beach', 'AI edit'), 'Beach, AI edit');
  assert.equal(madeFrom('Beach, AI edit', 'AI edit'), 'Beach, AI edit');
  assert.equal(madeFrom(undefined, 'AI edit'), undefined);
});

test('without a name, the day it was added stands in', () => {
  const createdAt = new Date(2026, 11, 31, 12).getTime();
  assert.equal(projectTitle({ createdAt }), 'Photo, Dec 31');
  assert.equal(projectTitle({ createdAt, name: 'Beach' }), 'Beach');
});
