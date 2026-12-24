/** Moves a cell's contents to another cell, swapping when the target is occupied. */
export function moveCell<T extends { id: string }>(cells: T[], sourceId: string, targetId: string): T[] {
  const source = cells.findIndex((cell) => cell.id === sourceId);
  const target = cells.findIndex((cell) => cell.id === targetId);
  if (source < 0 || target < 0 || source === target) return cells;

  const next = cells.slice();
  [next[source], next[target]] = [next[target], next[source]];
  return next;
}
