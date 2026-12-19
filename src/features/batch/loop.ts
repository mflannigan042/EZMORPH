import { markDone, markFailed, markWorking, nextQueued, skipQueued, type BatchItem } from './queue.ts';

const CANCELLED = 'Cancelled';

/**
 * Runs the queue one photo at a time. A photo that throws is marked failed and the next one starts.
 * Setting `cancel.current` stops after the photo in progress and marks the rest skipped, with `skipReason()`
 * as the reason (Cancelled by default). `index` is the photo's place in the batch, from 1. `pause` gives
 * the screen a chance to repaint between photos.
 */
export async function runQueue<O>(a: {
  items: BatchItem[];
  cancel: { current: boolean };
  process: (item: BatchItem, index: number) => Promise<{ output: O; inBytes: number | null }>;
  bytesOf: (out: O) => number;
  failReason: (err: unknown) => string;
  skipReason?: () => string;
  pause: () => Promise<void>;
  onItems: (items: BatchItem[]) => void;
  onOutput: (id: string, out: O) => void;
}): Promise<void> {
  let items = a.items;
  const set = (next: BatchItem[]) => {
    items = next;
    a.onItems(next);
  };

  for (;;) {
    if (a.cancel.current) {
      set(skipQueued(items, a.skipReason?.() ?? CANCELLED));
      return;
    }
    const item = nextQueued(items);
    if (!item) return;
    const index = items.findIndex((i) => i.id === item.id) + 1;
    set(markWorking(items, item.id));
    await a.pause();
    try {
      const { output, inBytes } = await a.process(item, index);
      a.onOutput(item.id, output);
      set(markDone(items, item.id, inBytes, a.bytesOf(output)));
    } catch (err) {
      set(markFailed(items, item.id, a.failReason(err)));
    }
    await a.pause();
  }
}
