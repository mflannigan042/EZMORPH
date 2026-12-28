/**
 * Whether the person is in the middle of something: pressing, typing, scrolling or moving a slider. Work that can wait
 * (the light around the logo, filter thumbnails) waits for it, so it never takes time from an edit. Web only; on phones
 * nothing is ever reported as busy.
 */
const REST_MS = 700;
let until = 0;
const mark = () => {
  until = performance.now() + REST_MS;
};
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  for (const type of ['pointerdown', 'input', 'keydown', 'wheel']) window.addEventListener(type, mark, { capture: true, passive: true });
}

export const isBusy = (): boolean => performance.now() < until;

/** Resolves once the screen has had a turn and nothing is being moved. */
export async function whenCalm(): Promise<void> {
  do await new Promise((next) => setTimeout(next, isBusy() ? 120 : 16));
  while (isBusy());
}
