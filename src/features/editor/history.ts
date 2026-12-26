/** Pure undo/redo steps behind useHistory, kept free of React so they can be tested directly. */

export const LIMIT = 60;

export type History<T> = { past: T[]; present: T; future: T[] };

/** Applies a patch; `merge` folds it into the current step instead of adding a new one. */
export function applyPatch<T extends object>(h: History<T>, patch: Partial<T>, merge: boolean): History<T> {
  const next = { ...h.present, ...patch };
  if (merge) return { ...h, present: next, future: [] };
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] };
}

export function undoStep<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  const prev = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
}

/** What the undo stack held before a change and no longer holds anywhere, so it can be let go of. */
export function droppedRefs<T, R>(before: History<T>, after: History<T>, refs: (value: T) => Iterable<R>): R[] {
  const held = (h: History<T>) => new Set([...h.past, h.present, ...h.future].flatMap((v) => [...refs(v)]));
  const kept = held(after);
  return [...held(before)].filter((r) => !kept.has(r));
}

export function redoStep<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest };
}
