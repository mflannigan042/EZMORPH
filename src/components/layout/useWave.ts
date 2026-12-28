import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

import { isSettled, springStep, waveOffset, type Spring } from './wave';

/** How far the wave moves on: per pixel the mouse travels or the list scrolls, and for each new choice, in radians. */
const PER_PIXEL = 0.014;
const PER_CHOICE = 2.4;
/** What the `nativeID` of each button's wrapper starts with. The wave runs through them in the order they are on the page. */
export const WAVE_ID = 'wave-';

/**
 * A wave that runs through a list of buttons on the web: each sits a little to the right of or behind its neighbors,
 * and the wave moves on as the mouse passes over, the list scrolls, or another button is chosen. It moves the page's
 * elements itself instead of drawing the list again, and does nothing while it is at rest. Straight with reduced motion.
 * Put the ref it returns on the list.
 */
export function useWave(reach: number, choice: string) {
  const reduced = useReducedMotion();
  const springs = useRef<Spring[]>([]);
  const phase = useRef(0);
  const frame = useRef(0);
  const list = useRef<ComponentRef<typeof View>>(null);

  const run = useCallback(() => {
    if (Platform.OS !== 'web' || frame.current) return;
    const items = (list.current as unknown as HTMLElement | null)?.querySelectorAll<HTMLElement>(`[id^="${WAVE_ID}"]`);
    if (!items?.length) return;
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.max(0, now - last) / 1000;
      last = now;
      let moving = false;
      items.forEach((el, i) => {
        const goal = reduced ? 0 : waveOffset(i, phase.current, reach);
        let s = reduced ? { x: 0, speed: 0 } : springStep(springs.current[i] ?? { x: 0, speed: 0 }, goal, seconds);
        if (isSettled(s, goal)) s = { x: goal, speed: 0 };
        else moving = true;
        springs.current[i] = s;
        el.style.transform = `translateX(${s.x.toFixed(2)}px)`;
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
      if (y !== null) push((e.clientY - y) * PER_PIXEL);
      y = e.clientY;
    };
    const onLeave = () => {
      y = null;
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
