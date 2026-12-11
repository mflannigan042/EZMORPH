import { useCallback, useRef, useState } from 'react';

const LIMIT = 60;
/** Changes from the same control within this window count as one step (a slider drag, typing). */
const MERGE_MS = 700;

type History<T> = { past: T[]; present: T; future: T[] };

/**
 * Undo/redo for one value. `update(patch, key)` records a step; repeated
 * updates with the same `key` in quick succession are merged into a single
 * step, so dragging a slider or typing a caption undoes in one go.
 */
export function useHistory<T extends object>(initial: T) {
  const [history, setHistory] = useState<History<T>>({ past: [], present: initial, future: [] });
  const last = useRef<{ key: string; at: number } | null>(null);

  const update = useCallback((patch: Partial<T>, key: string) => {
    const now = Date.now();
    const merge = last.current?.key === key && now - last.current.at < MERGE_MS;
    last.current = { key, at: now };
    setHistory((h) => {
      const next = { ...h.present, ...patch };
      if (merge) return { ...h, present: next, future: [] };
      return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    last.current = null;
    setHistory((h) => {
      if (!h.past.length) return h;
      const prev = h.past[h.past.length - 1];
      return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] };
    });
  }, []);

  const redo = useCallback(() => {
    last.current = null;
    setHistory((h) => {
      if (!h.future.length) return h;
      const [next, ...rest] = h.future;
      return { past: [...h.past, h.present], present: next, future: rest };
    });
  }, []);

  /** Replaces the value and clears undo/redo (used when opening a saved project). */
  const reset = useCallback((value: T) => {
    last.current = null;
    setHistory({ past: [], present: value, future: [] });
  }, []);

  return {
    value: history.present,
    update,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
