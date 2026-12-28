import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

import { GROW, GROW_INNER, isSettled, nearness, springStep, waveOffset, type Spring } from './wave';

/** How far the wave moves on: per pixel the mouse travels or the list scrolls, and for each new choice, in radians. */
const PER_PIXEL = 0.014;
const PER_CHOICE = 2.4;
/** What the `nativeID` of each button's wrapper starts with. The wave runs through them in the order they are on the page. */
export const WAVE_ID = 'wave-';
/** The same for buttons that grow under the mouse but stay out of the wave, and for what is written in a button. */
export const STILL_ID = 'still-';
export const INNER_ID = 'inner-';
/** Growing runs on the same spring as the wave, whose resting tolerance is in pixels. */
const SCALE = 100;

/**
 * A wave that runs through a list of buttons on the web: each sits a little to the right of or behind its neighbors,
 * and the wave moves on as the mouse passes over, the list scrolls, or another button is chosen. It moves the page's
 * elements itself instead of drawing the list again, and does nothing while it is at rest. The button under the mouse
 * grows, and the ones next to it a little. Straight and still with reduced motion.
 * Put the ref it returns on the list.
 */
export function useWave(reach: number, choice: string) {
  const reduced = useReducedMotion();
  const springs = useRef<Spring[]>([]);
  const sizes = useRef<Spring[]>([]);
  /** Where the mouse is over the list, down the window; null when it is not. */
  const mouse = useRef<number | null>(null);
  const phase = useRef(0);
  const frame = useRef(0);
  const list = useRef<ComponentRef<typeof View>>(null);

  const run = useCallback(() => {
    if (Platform.OS !== 'web' || frame.current) return;
    const items = (list.current as unknown as HTMLElement | null)?.querySelectorAll<HTMLElement>(`[id^="${WAVE_ID}"], [id^="${STILL_ID}"]`);
    if (!items?.length) return;
    const parts = [...items].map((el) => ({ el, inner: el.querySelector<HTMLElement>(`[id^="${INNER_ID}"]`), waves: el.id.startsWith(WAVE_ID) }));
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.max(0, now - last) / 1000;
      last = now;
      let moving = false;
      // All read before any is moved. Growing from the middle of the left edge leaves a button's middle where it is.
      const at = mouse.current;
      const near = parts.map(({ el }) => {
        if (reduced || at === null) return 0;
        const box = el.getBoundingClientRect();
        return nearness(at - (box.top + box.height / 2));
      });
      const step = (list: Spring[], i: number, goal: number): number => {
        let s = reduced ? { x: goal, speed: 0 } : springStep(list[i] ?? { x: 0, speed: 0 }, goal, seconds);
        if (isSettled(s, goal)) s = { x: goal, speed: 0 };
        else moving = true;
        list[i] = s;
        return s.x;
      };
      let place = 0;
      parts.forEach(({ el, inner, waves }, i) => {
        const grown = Math.max(0, step(sizes.current, i, near[i] * SCALE) / SCALE);
        // A big button comes back to the left edge, so it never leaves the rail.
        const x = waves ? step(springs.current, i, reduced ? 0 : waveOffset(place++, phase.current, reach) * (1 - near[i])) : 0;
        el.style.transformOrigin = 'left center';
        el.style.transform = `translateX(${x.toFixed(2)}px) scale(${(1 + GROW * grown).toFixed(4)})`;
        el.style.zIndex = grown > 0.5 ? '1' : '';
        if (inner) {
          inner.style.transformOrigin = 'left center';
          inner.style.transform = `scale(${(1 + GROW_INNER * grown).toFixed(4)})`;
        }
      });
      frame.current = moving ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [reach, reduced]);

  const push = useCallback(
    (by: number) => {
      phase.current += by;
      run();
    },
    [run],
  );

  // It starts straight and swells into the wave, and moves on with every new choice.
  useEffect(() => push(PER_CHOICE), [choice, push]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [run],
  );

  useEffect(() => {
    const el = list.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    let y: number | null = null;
    let top = 0;
    const onMove = (e: PointerEvent) => {
      const by = y === null ? 0 : (e.clientY - y) * PER_PIXEL;
      y = e.clientY;
      mouse.current = e.pointerType === 'touch' ? null : y;
      push(by);
    };
    const onLeave = () => {
      y = null;
      mouse.current = null;
      push(0);
    };
    const onScroll = (e: Event) => {
      const now = (e.target as HTMLElement).scrollTop;
      push((now - top) * PER_PIXEL);
      top = now;
    };
    // A list with nothing to scroll still answers the wheel.
    const onWheel = (e: WheelEvent) => {
      const box = el.firstElementChild;
      if (box && box.scrollHeight <= box.clientHeight + 1) push(e.deltaY * PER_PIXEL * 0.5);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('scroll', onScroll, true); // scroll events don't travel up, so they are caught on the way down
    el.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('scroll', onScroll, true);
      el.removeEventListener('wheel', onWheel);
    };
  }, [push]);

  return list;
}
