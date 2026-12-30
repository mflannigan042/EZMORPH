import { capPhotos } from '../import/limits.ts';
import type { PickedPhoto } from '../import/pickPhotos.ts';
import { MAX_BATCH } from './batchRules.ts';

export { MAX_BATCH };

export type BatchItem = {
  id: string;
  name: string;
  status: 'queued' | 'working' | 'done' | 'failed' | 'skipped';
  inBytes: number | null;
  outBytes: number | null;
  /** Why a photo failed or was skipped. */
  reason: string | null;
};

/** A picked photo the picker rejected starts as skipped, with its reason. */
export function fromPicked(photos: PickedPhoto[]): BatchItem[] {
  return photos.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.skipped ? 'skipped' : 'queued',
    inBytes: null,
    outBytes: null,
    reason: p.skipped,
  }));
}

/** Adds photos up to `max` in all (what the plan allows) and says how many did not fit. */
export function addToQueue(items: BatchItem[], more: BatchItem[], max: number = MAX_BATCH): { items: BatchItem[]; dropped: number } {
  const { keep, dropped } = capPhotos(more, Math.min(max, MAX_BATCH) - items.length);
  return { items: [...items, ...keep], dropped };
}

/** Takes one photo out of the list, before a run. */
export const removeFromQueue = (items: BatchItem[], id: string): BatchItem[] => items.filter((i) => i.id !== id);

export const nextQueued = (items: BatchItem[]): BatchItem | null => items.find((i) => i.status === 'queued') ?? null;

const patch = (items: BatchItem[], id: string, change: Partial<BatchItem>) =>
  items.map((i) => (i.id === id ? { ...i, ...change } : i));

export const markWorking = (items: BatchItem[], id: string) => patch(items, id, { status: 'working', reason: null });

export const markDone = (items: BatchItem[], id: string, inBytes: number | null, outBytes: number) =>
  patch(items, id, { status: 'done', inBytes, outBytes, reason: null });

export const markFailed = (items: BatchItem[], id: string, reason: string) => patch(items, id, { status: 'failed', reason });

/** Everything still waiting becomes skipped, for Cancel. */
export const skipQueued = (items: BatchItem[], reason: string): BatchItem[] =>
  items.map((i) => (i.status === 'queued' ? { ...i, status: 'skipped', reason } : i));

/** How much of `total` is handled, 0 to 100. */
export const percentOf = (processed: number, total: number): number => (total <= 0 ? 0 : Math.min(100, Math.round((processed / total) * 100)));

/**
 * Counts and totals. `processed` is photos run through the batch (done or failed); skipped photos never ran, so they are not progress.
 * The byte totals cover finished photos whose input size is known, so before and after compare like with like.
 */
export function summary(items: BatchItem[]) {
  const count = (s: BatchItem['status']) => items.filter((i) => i.status === s).length;
  const done = items.filter((i) => i.status === 'done' && i.inBytes !== null);
  return {
    total: items.length,
    done: count('done'),
    failed: count('failed'),
    skipped: count('skipped'),
    processed: count('done') + count('failed'),
    inBytes: done.reduce((n, i) => n + (i.inBytes ?? 0), 0),
    outBytes: done.reduce((n, i) => n + (i.outBytes ?? 0), 0),
  };
}
