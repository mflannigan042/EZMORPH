/// <reference types="node" />
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { test } from 'node:test';

import { releaseUri } from './releaseUri.ts';

test('a blob address stops resolving once released', () => {
  const uri = URL.createObjectURL(new Blob(['x']));
  assert.ok(resolveObjectURL(uri));
  releaseUri(uri);
  assert.equal(resolveObjectURL(uri), undefined);
});

test('other addresses and missing ones are left alone', () => {
  assert.doesNotThrow(() => {
    releaseUri('file:///photo.jpg');
    releaseUri('https://example.com/a.jpg');
    releaseUri(undefined);
    releaseUri(null);
  });
});
