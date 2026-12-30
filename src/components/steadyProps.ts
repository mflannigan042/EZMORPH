/** The part of `steady` without React, so it can be tested. */

type Props = Record<string, unknown>;
type Handler = (...args: unknown[]) => unknown;

const isHandler = (key: string, value: unknown): value is Handler => typeof value === 'function' && /^on[A-Z]/.test(key);

/**
 * Swaps each handler (`onPress`, `onChange`…) for one that never changes and calls the newest, so a new function every
 * time the parent is drawn doesn't count as a change.
 */
export function handlerKeeper(first: Props) {
  let latest = first;
  const made = new Map<string, Handler>();
  return {
    /** Call once the new props are on the screen. */
    keep(props: Props) {
      latest = props;
    },
    steady(props: Props): Props {
      const out: Props = {};
      for (const key of Object.keys(props)) {
        if (!isHandler(key, props[key])) {
          out[key] = props[key];
          continue;
        }
        let handler = made.get(key);
        if (!handler) made.set(key, (handler = (...args) => (latest[key] as Handler | undefined)?.(...args)));
        out[key] = handler;
      }
      return out;
    },
  };
}

/** Whether two sets of props draw the same. A list (of styles, say) is compared by what is in it. */
export function sameProps(a: Props, b: Props): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && same(a[k], b[k]));
}

const same = (a: unknown, b: unknown): boolean =>
  Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i])));
