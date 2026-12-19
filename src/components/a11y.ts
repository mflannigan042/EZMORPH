/**
 * Accessibility props that read the same on web and phones.
 *
 * react-native-web 0.21 drops `accessibilityState` and `accessibilityValue`, and React Native has no
 * `aria-pressed` or `aria-current`, so each helper sets the web prop and the native one together.
 * Spread the result onto a Pressable.
 */

/** A toggle, or one choice among several, drawn as a button. Never `aria-selected`: that is invalid on a button. */
export const pressedProps = (on: boolean) => ({ 'aria-pressed': on, accessibilityState: { selected: on } }) as const;

/** The active destination in a navigation list. */
export const currentProps = (on: boolean) =>
  ({ 'aria-current': on ? ('page' as const) : undefined, accessibilityState: { selected: on } }) as const;
