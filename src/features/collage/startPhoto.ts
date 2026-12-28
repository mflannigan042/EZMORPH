/** Rules for the collage that starts from the photo being worked on. Pure, so they can be tested. */

type Cell = { id: string; image: unknown };

/** What the collage last started from: the photo and its edits, and the cell it is in. */
export type Start = { key: string; cell: string };

/**
 * Whether to put the current photo in: when there is no collage yet, or when that photo is still the only one in it and
 * has been edited (or changed for another) since. A collage with other photos is never touched.
 */
export function wantsStart(cells: readonly Cell[], last: Start | null, key: string): boolean {
  if (!cells.length) return true;
  const filled = cells.filter((c) => c.image);
  return last !== null && filled.length === 1 && filled[0].id === last.cell && last.key !== key;
}

/** Puts new photos in: the empty cells first (`first` before the others), then in cells of their own, up to `most`. */
export function fillCells<T extends Cell>(cells: readonly T[], added: readonly T[], most: number, first?: string): T[] {
  // One that couldn't be opened has nothing to put in an empty cell.
  const good = added.filter((a) => a.image);
  const next = [...cells];
  const empty = next.map((c, i) => ({ c, i })).filter(({ c }) => !c.image);
  empty.sort((a, b) => Number(b.c.id === first) - Number(a.c.id === first));
  const used = new Set<T>();
  empty.forEach(({ c, i }, n) => {
    const a = good[n];
    if (!a) return;
    next[i] = { ...a, id: c.id };
    used.add(a);
  });
  return [...next, ...added.filter((a) => !used.has(a) && (a.image || !empty.length))].slice(0, most);
}
