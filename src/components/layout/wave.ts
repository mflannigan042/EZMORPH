/** The maths of the side rail's wave: how far each button sits to the right, and the spring that takes it there. Pure. */

/** How much further along the wave each button is than the one above it, in radians. */
const STEP = (35 * Math.PI) / 180;
const STIFFNESS = 260;
const DAMPING = 20;

/** Where button `index` belongs, from 0 to `reach` pixels, when the wave has moved on by `phase`. */
export const waveOffset = (index: number, phase: number, reach: number): number => (reach / 2) * (1 - Math.cos(index * STEP + phase));

/** How much bigger the button under the mouse is, and what is written in it on top of that. */
export const GROW = 0.12;
export const GROW_INNER = 0.1;

/** How much of that a button gets, 0..1, with its middle `away` pixels from the mouse: the ones next to it grow a little too. */
export const nearness = (away: number): number => {
  const t = Math.min(1, Math.abs(away) / 96);
  return (1 - t * t) ** 2;
};

export type Spring = { x: number; speed: number };

/** The spring `seconds` later, on its way to `goal`. Small steps keep it steady after a slow frame. */
export function springStep({ x, speed }: Spring, goal: number, seconds: number): Spring {
  const steps = Math.max(1, Math.ceil(Math.min(seconds, 0.1) / 0.008));
  const dt = Math.min(seconds, 0.1) / steps;
  for (let i = 0; i < steps; i++) {
    speed += ((goal - x) * STIFFNESS - speed * DAMPING) * dt;
    x += speed * dt;
  }
  return { x, speed };
}

export const isSettled = ({ x, speed }: Spring, goal: number): boolean => Math.abs(goal - x) < 0.05 && Math.abs(speed) < 0.5;
