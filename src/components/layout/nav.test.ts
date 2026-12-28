/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TOOLS, railAction, routeFor } from './nav.ts';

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
  assert.equal(routeFor('video').pathname, '/video');
});

test('TOOLS lists the ten tools once each, Export only for phones', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.id).sort(),
    ['ai', 'background', 'border', 'compress', 'export', 'filter', 'resize', 'stickers', 'text', 'upscale'],
  );
  assert.equal(TOOLS.filter((t) => t.group === 'tools').length, 4);
  assert.deepEqual(TOOLS.filter((t) => t.group === 'phone').map((t) => t.id), ['export']);
});

test('A tool picked on the editor for the same project changes the tool in place', () => {
  assert.equal(railAction('/editor', 'p1', 'compress', 'p1'), 'setParams');
  assert.equal(railAction('/editor', 'p1', 'compress', null), 'setParams');
  assert.equal(railAction('/editor', undefined, 'border'), 'setParams');
});

test('A tool picked with no photo open goes to Home to ask for one', () => {
  assert.equal(railAction('/home', undefined, 'compress'), 'start');
  assert.equal(railAction('/projects', null, 'upscale'), 'start');
  assert.equal(railAction('/batch', undefined, 'resize'), 'start');
  assert.equal(railAction('/home', undefined, 'collage'), 'navigate');
  assert.equal(railAction('/home', undefined, 'video'), 'navigate');
});

test('Leaving the editor, or opening another project, is a push', () => {
  assert.equal(railAction('/projects', 'p1', 'compress', 'p1'), 'push');
  assert.equal(railAction('/collage', null, 'compress', 'p1'), 'push');
  assert.equal(railAction('/editor', 'p1', 'compress', 'p2'), 'push');
});

test('A page target navigates, so a repeated click never stacks a second copy of the page', () => {
  assert.equal(railAction('/editor', 'p1', 'home', 'p1'), 'navigate');
  assert.equal(railAction('/editor', 'p1', 'batch'), 'navigate');
  assert.equal(railAction('/editor', 'p1', 'video', 'p1'), 'navigate');
  assert.equal(railAction('/video', null, 'video'), 'navigate');
  assert.equal(railAction('/home', undefined, 'home'), 'navigate');
  assert.equal(railAction('/batch', undefined, 'projects', 'p1'), 'navigate');
  assert.equal(railAction('/settings', null, 'settings'), 'navigate');
});
