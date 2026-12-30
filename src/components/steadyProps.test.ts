import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handlerKeeper, sameProps } from './steadyProps.ts';

test('a new handler is not a change, and the newest one is called', () => {
  const calls: string[] = [];
  const first = { label: 'Heart', onPress: () => calls.push('old') };
  const next = { label: 'Heart', onPress: () => calls.push('new') };
  const keeper = handlerKeeper(first);
  const a = keeper.steady(first);
  const b = keeper.steady(next);
  assert.ok(sameProps(a, b));
  (a.onPress as () => void)();
  keeper.keep(next);
  (a.onPress as () => void)();
  assert.deepEqual(calls, ['old', 'new']);
});

test('a handler that is taken away or added is a change', () => {
  const keeper = handlerKeeper({});
  assert.equal(sameProps(keeper.steady({ onPress: () => {} }), keeper.steady({ onPress: undefined })), false);
  assert.equal(sameProps(keeper.steady({ onPress: () => {} }), keeper.steady({})), false);
});

test('a handler passes on what it is given and what comes back', () => {
  const keeper = handlerKeeper({ onChange: (v: number) => v * 2 });
  assert.equal((keeper.steady({ onChange: () => 0 }).onChange as (v: number) => number)(21), 42);
});

test('plain values, and lists of them, are compared by value', () => {
  const style = { margin: 1 };
  assert.ok(sameProps({ value: 4, style: [style, false] }, { value: 4, style: [style, false] }));
  assert.equal(sameProps({ value: 4 }, { value: 5 }), false);
  assert.equal(sameProps({ style: [style] }, { style: [{ margin: 1 }] }), false);
  // A function that draws something is not a handler: a new one may draw something else.
  assert.equal(sameProps({ render: () => 1 }, { render: () => 1 }), false);
});
