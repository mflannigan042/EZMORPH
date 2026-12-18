/**
 * The value a slider moves to when a key is pressed on it (WAI-ARIA slider pattern), or null for a
 * key that does nothing. Arrow keys move one step, Page Up and Page Down move a tenth of the range,
 * Home and End jump to the ends. The result stays between `min` and `max`.
 */
export function sliderKeyValue(key: string, value: number, min: number, max: number, step = 1): number | null {
  const page = Math.max(step, (max - min) / 10);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(value + step);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(value - step);
    case 'PageUp':
      return clamp(value + page);
    case 'PageDown':
      return clamp(value - page);
    case 'Home':
      return min;
    case 'End':
      return max;
    default:
      return null;
  }
}
