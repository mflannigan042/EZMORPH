/**
 * Whether the person is in the middle of something: pressing, typing, scrolling or moving a slider. Work that can wait
 * (the light around the logo, filter thumbnails, saving) waits for it, so it never takes time from an edit. The web
 * watches the whole page. Phones are told: by the root view about each touch, and by the undo history about each change.
 */
const REST_MS = 700;
let until = 0;
export const markBusy = (): void => {
  until = performance.now() + REST_MS;
};
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  for (const type of ['pointerdown', 'input', 'keydown', 'wheel']) window.addEventListener(type, markBusy, { capture: true, passive: true });
}

export const isBusy = (): boolean => performance.now() < until;

/** Resolves once the screen has had a turn and nothing is being moved, or after `most` milliseconds. */
export async function whenCalm(most = Infinity): Promise<void> {
  const end = performance.now() + most;
  do await new Promise((next) => setTimeout(next, isBusy() ? 120 : 16));
  while (isBusy() && performance.now() < end);
}
