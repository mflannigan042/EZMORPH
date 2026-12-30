/**
 * Every analytics event EZMorph can send, and the only properties each may carry.
 * Keep this list short. Nothing here may hold a photo, a file name, a text the user typed,
 * an email address or a phone number: only counts and choices from fixed lists.
 */
export type EventMap = {
  /** Finished the intro slides. */
  onboarding_done: Record<string, never>;
  /** Pressed one of the buttons on the plan step that ends onboarding. */
  plan_choice: { plan: 'free' | 'pro' | 'max' };
  /** A person signed in during this visit (not a returning session). */
  sign_in: { method: 'google' | 'apple' | 'email' | 'phone' };
  paywall_view: Record<string, never>;
  checkout_start: { plan: 'pro' | 'max'; period: 'monthly' | 'yearly' };
  /** A Free account pressed something that needs a paid plan: an AI tool, Upscale, a filter or a border. */
  lock_press: { tool: 'ai' | 'upscale' | 'filter' | 'border' };
  /** A paid plan turned on during this visit: the purchase went through. `plan` is pro or max. */
  pro_active: { plan: string; source: string };
  photo_open: Record<string, never>;
  export_done: { format: 'jpg' | 'webp' | 'png'; preset: string; seconds_since_photo: number };
  export_fail: { stage: 'draw' | 'encode' | 'save' | 'other' };
  /** Batch, Collage or Video finished (`ok`) or failed. Stopping it before anything was made is not counted. */
  tool_export: { tool: 'batch' | 'collage' | 'video'; format: string; ok: boolean };
  ai_edit: { op: 'expand' | 'background' | 'remove' | 'cutout' | 'upscale'; ok: boolean };
};

export type EventName = keyof EventMap;

/** The property names each event may send. Anything else is dropped before sending. */
export const EVENT_PROPS: { [K in EventName]: readonly (keyof EventMap[K] & string)[] } = {
  onboarding_done: [],
  plan_choice: ['plan'],
  sign_in: ['method'],
  paywall_view: [],
  checkout_start: ['plan', 'period'],
  lock_press: ['tool'],
  pro_active: ['plan', 'source'],
  photo_open: [],
  export_done: ['format', 'preset', 'seconds_since_photo'],
  export_fail: ['stage'],
  tool_export: ['tool', 'format', 'ok'],
  ai_edit: ['op', 'ok'],
};

const MAX_TEXT = 40;

/** Keeps only the allowed properties of an event, and only plain short values. */
export function cleanProps(name: EventName, props: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const key of EVENT_PROPS[name] as readonly string[]) {
    const value = props[key];
    if (typeof value === 'string') out[key] = value.slice(0, MAX_TEXT);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = Math.round(value);
    else if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}
