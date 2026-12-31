/**
 * Rules for AI edits that need no Firebase or network, so they can be tested directly.
 */

export type AiOp = 'expand' | 'background' | 'remove' | 'cutout';
export const AI_OPS: readonly AiOp[] = ['expand', 'background', 'remove', 'cutout'];

/** Aspect ratios the image model accepts. The app sends the closest one. */
export const AI_ASPECTS = ['1:1', '4:5', '5:4', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16'] as const;

export const MAX_PROMPT_CHARS = 200;
/** Base64 characters of the photo the app uploads (about 5 MB of image). */
export const MAX_IMAGE_CHARS = 7_000_000;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Usage resets on the first of each month, UTC. */
export function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7);
}

/** One running AI edit is remembered for this long. A function call is cut off at 120 seconds, so a slot never outlives it by much. */
export const SLOT_TTL_MS = 150_000;

/** What is stored in `aiUsage/{uid}`: this month's count, and the start times of edits that are running right now. */
export type Usage = { month: string; used: number };
export type UsageDoc = Partial<Usage> & { running?: unknown };

/** Usage as of `month`: last month's count no longer applies. */
export function usageFor(stored: Partial<Usage> | undefined, month: string): Usage {
  return stored?.month === month && typeof stored.used === 'number' ? { month, used: stored.used } : { month, used: 0 };
}

/** Edits still running at `now`. An edit whose function died without cleaning up stops counting after SLOT_TTL_MS. */
export function liveSlots(stored: UsageDoc | undefined, now: number): number[] {
  const list = Array.isArray(stored?.running) ? (stored.running as unknown[]) : [];
  return list.filter((t): t is number => typeof t === 'number' && now - t < SLOT_TTL_MS);
}

export type TakeResult =
  | { ok: true; usage: Usage; running: number[]; slot: number }
  | { ok: false; reason: 'monthly' | 'concurrent'; usage: Usage };

/**
 * Starts one AI edit: needs a free place among the edits running at once, and one edit left in this
 * month's allowance. Nothing is taken when either is missing.
 */
export function takeEdit(
  stored: UsageDoc | undefined,
  month: string,
  now: number,
  limits: { aiEditsPerMonth: number; concurrentEdits: number },
): TakeResult {
  const usage = usageFor(stored, month);
  const running = liveSlots(stored, now);
  if (running.length >= limits.concurrentEdits) return { ok: false, reason: 'concurrent', usage };
  if (usage.used >= limits.aiEditsPerMonth) return { ok: false, reason: 'monthly', usage };
  let slot = now;
  while (running.includes(slot)) slot += 1; // two edits can start in the same millisecond
  return { ok: true, usage: { month, used: usage.used + 1 }, running: [...running, slot], slot };
}

/**
 * Ends an edit: frees its place, and when it failed also gives its edit back (only if it was taken this month,
 * so an edit that straddles midnight on the 1st can't push the new month below zero).
 */
export function settleEdit(
  stored: UsageDoc | undefined,
  month: string,
  now: number,
  slot: number,
  failed: boolean,
): { usage: Usage; running: number[] } {
  const current = usageFor(stored, month);
  const running = liveSlots(stored, now).filter((t) => t !== slot);
  return { usage: failed ? { month, used: Math.max(0, current.used - 1) } : current, running };
}

/** The sentence shown when the edit can't start. */
export function refusalMessage(reason: 'monthly' | 'concurrent', limits: { aiEditsPerMonth: number; concurrentEdits: number }): string {
  if (reason === 'concurrent') {
    const n = limits.concurrentEdits;
    return `Your plan runs ${n} AI edit${n === 1 ? '' : 's'} at a time. Wait for one to finish.`;
  }
  return `You’ve used all ${limits.aiEditsPerMonth} AI edits for this month. They reset on the 1st.`;
}

export function buildPrompt(op: AiOp, text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const tail =
    'Every person keeps exactly the clothing and coverage they have in the original photo. Do not add text, borders, logos or watermarks.';
  switch (op) {
    case 'expand':
      return `Extend this photo outward so it fills the whole frame. Keep the original photo exactly as it is and continue the scene naturally past its edges, matching the lighting, perspective and detail. Where a person continues past the edge, continue their clothing too, fully covered in everyday clothes unless the photo shows otherwise. ${tail}`;
    case 'background':
      return `Change only the background of this photo to: ${clean}. Keep the people and objects in the foreground exactly as they are, with clean edges, the same pose, lighting and colors. ${tail}`;
    case 'cutout':
      return `Remove the entire background of this photo and replace it with a single flat, solid, pure bright green (#00FF00) color that fills the whole frame, edge to edge. Keep the main subject (the people, animals or objects in the foreground) exactly as it is, with sharp clean edges, natural fine detail such as hair, and no green tint, glow or shadow on the subject. The green must be perfectly uniform with no gradient, texture, floor shadow or reflection. ${tail}`;
    case 'remove':
      return `Remove ${clean} from this photo and fill the space so it looks natural and matches the surroundings. Change nothing else. ${tail}`;
  }
}

/** The Gemini request for one edit. `store: false` because Google otherwise keeps the photo and result for days. */
export function buildEditBody(model: string, op: AiOp, text: string, image: string, mimeType: string, aspect: string) {
  return {
    model,
    store: false,
    input: [
      { type: 'text', text: buildPrompt(op, text) },
      { type: 'image', mime_type: mimeType, data: image },
    ],
    response_format: [{ type: 'image', mime_type: 'image/jpeg', aspect_ratio: aspect }],
  };
}

export type GeminiCause = 'access' | 'billing' | 'model' | 'quota' | 'request' | 'google';

/**
 * Why Google refused an AI edit, for the function logs, and what to tell the person. Only trouble that a
 * later try can fix says "busy"; missing access, billing or a wrong model name needs the owner, so it must not.
 */
export function geminiFailure(status: number, body: string): { cause: GeminiCause; retry: boolean; message: string } {
  const notCharged = 'You weren’t charged an edit.';
  const down = `AI tools aren’t available right now. Please try again later. ${notCharged}`;
  // A free project gets 429 with "limit: 0 requests per day on Free Tier": waiting never helps, turning billing on does.
  const noPaidTier = status === 429 && /limit: 0\b|free tier/i.test(body);
  if (status === 402 || noPaidTier || ((status === 400 || status === 403) && /billing/i.test(body))) return { cause: 'billing', retry: false, message: down };
  // The Vertex AI API is off, or the function's service account lacks the Vertex AI User role.
  if (status === 401 || status === 403) return { cause: 'access', retry: false, message: down };
  if (status === 404) return { cause: 'model', retry: false, message: down };
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return { cause: 'request', retry: false, message: `The AI couldn’t make that edit. Try a different photo or request. ${notCharged}` };
  }
  return {
    cause: status === 429 ? 'quota' : 'google',
    retry: true,
    message: `AI is busy right now. Please try again in a moment. ${notCharged}`,
  };
}

/** Pulls the first image out of the model's answer. */
export function imageFromResponse(body: unknown): { mime: string; data: string } | null {
  const steps = (body as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(steps)) return null;
  for (const step of steps as { type?: string; content?: unknown }[]) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const part of step.content as { type?: string; data?: unknown; mime_type?: unknown }[]) {
      if (part?.type === 'image' && typeof part.data === 'string' && part.data) {
        return { mime: typeof part.mime_type === 'string' ? part.mime_type : 'image/jpeg', data: part.data };
      }
    }
  }
  return null;
}
