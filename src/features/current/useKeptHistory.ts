import { useRef } from 'react';

import { applyPatch, droppedRefs, undoStep, type History } from '@/features/editor/history';

import { markBusy } from '@/lib/busy';

import { useKept } from './useKept';

/** Changes from the same control within this window are one step, as in the editor. */
const MERGE_MS = 700;

/**
 * `useKept` with undo. `refs` names the things a value holds on to (photos), and `release` is called for
 * each one that neither the screen nor any undo step holds any more.
 */
export function useKeptHistory<T extends object, R>(key: string, initial: T, refs: (value: T) => Iterable<R>, release: (ref: R) => void) {
  const [history, setHistory] = useKept<History<T>>(key, { past: [], present: initial, future: [] });
  const last = useRef<{ step: string; at: number } | null>(null);

  const commit = (next: (h: History<T>) => History<T>) => {
    let gone: R[] = [];
    setHistory((h) => {
      const n = next(h);
      gone = droppedRefs(h, n, refs);
      return n;
    });
    gone.forEach(release);
  };

  return {
    value: history.present,
    canUndo: history.past.length > 0,
    /** An edit the person can undo. A patch that changes nothing records nothing. */
    change: (patch: (value: T) => Partial<T>, step: string) => {
      markBusy();
      const now = Date.now();
      commit((h) => {
        const p = patch(h.present);
        if ((Object.keys(p) as (keyof T)[]).every((k) => Object.is(p[k], h.present[k]))) return h;
        const merge = last.current?.step === step && now - last.current.at < MERGE_MS;
        last.current = { step, at: now };
        return applyPatch(h, p, merge);
      });
    },
    /** A change that is not an edit (the first photos, a run's progress). */
    amend: (patch: (value: T) => Partial<T>) => commit((h) => ({ ...h, present: { ...h.present, ...patch(h.present) } })),
    undo: () => {
      last.current = null;
      // There is no redo on these pages, so the undone step is not kept.
      commit((h) => ({ ...undoStep(h), future: [] }));
    },
    /** Makes the present value the starting point. */
    forget: () => {
      last.current = null;
      commit((h) => ({ ...h, past: [], future: [] }));
    },
  };
}
