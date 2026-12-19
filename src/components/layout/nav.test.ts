/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TOOLS, routeFor } from './nav.ts';

test('routeFor sends tools to the editor with the project', () => {
  assert.deepEqual(routeFor('compress', 'p1'), { pathname: '/editor', params: { project: 'p1', tool: 'compress' } });
  assert.deepEqual(routeFor('border'), { pathname: '/editor', params: { tool: 'border' } });
});

test('routeFor maps the other destinations', () => {
  assert.equal(routeFor('home').pathname, '/home');
  assert.equal(routeFor('projects').pathname, '/projects');
  assert.equal(routeFor('settings').pathname, '/settings');
  assert.equal(routeFor('batch').pathname, '/batch');
  assert.equal(routeFor('collage').pathname, '/collage');
});

test('TOOLS lists the eight tools once each', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.id).sort(),
    ['ai', 'border', 'compress', 'filter', 'resize', 'stickers', 'text', 'upscale'],
  );
  assert.equal(TOOLS.filter((t) => t.group === 'tools').length, 4);
});
