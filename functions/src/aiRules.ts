/**
 * Rules for AI edits that need no Firebase or network, so they can be tested directly.
 */

export type AiOp = 'expand' | 'background' | 'remove' | 'cutout';
export const AI_OPS: readonly AiOp[] = ['expand', 'background', 'remove', 'cutout'];

/** Monthly AI edits per plan. A free trial gets the smallest allowance whatever the plan. */
export const AI_LIMITS = { monthly: 60, yearly: 60, lifetime: 30, trial: 5 } as const;

/** Aspect ratios the image model accepts. The app sends the closest one. */
export const AI_ASPECTS = ['1:1', '4:5', '5:4', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16'] as const;

export const MAX_PROMPT_CHARS = 200;
/** Base64 characters of the photo the app uploads (about 5 MB of image). */
export const MAX_IMAGE_CHARS = 7_000_000;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function monthlyLimit(plan: string | null | undefined, status: string | null | undefined): number {
  if (status === 'trialing') return AI_LIMITS.trial;
  if (plan === 'lifetime') return AI_LIMITS.lifetime;
  return AI_LIMITS.monthly;
}

/** Usage resets on the first of each month, UTC. */
export function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7);
}

export type Usage = { month: string; used: number };

/** Usage as of `month`: last month's count no longer applies. */
export function usageFor(stored: Partial<Usage> | undefined, month: string): Usage {
  return stored?.month === month && typeof stored.used === 'number' ? { month, used: stored.used } : { month, used: 0 };
}

/** Takes one edit from the allowance, or says there is none left. */
export function reserve(stored: Partial<Usage> | undefined, month: string, limit: number): { ok: boolean; usage: Usage } {
  const current = usageFor(stored, month);
  if (current.used >= limit) return { ok: false, usage: current };
  return { ok: true, usage: { month, used: current.used + 1 } };
}

/** Gives back an edit that failed, but only if it was taken this month. */
export function refund(stored: Partial<Usage> | undefined, month: string): Usage {
  const current = usageFor(stored, month);
  return { month, used: Math.max(0, current.used - 1) };
}

export function buildPrompt(op: AiOp, text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const tail = 'Do not add text, borders, logos or watermarks.';
  switch (op) {
    case 'expand':
      return `Extend this photo outward so it fills the whole frame. Keep the original photo exactly as it is and continue the scene naturally past its edges, matching the lighting, perspective and detail. ${tail}`;
    case 'background':
      return `Change only the background of this photo to: ${clean}. Keep the people and objects in the foreground exactly as they are, with clean edges, the same pose, lighting and colors. ${tail}`;
    case 'cutout':
      return `Remove the entire background of this photo and replace it with a single flat, solid, pure bright green (#00FF00) color that fills the whole frame, edge to edge. Keep the main subject (the people, animals or objects in the foreground) exactly as it is, with sharp clean edges, natural fine detail such as hair, and no green tint, glow or shadow on the subject. The green must be perfectly uniform with no gradient, texture, floor shadow or reflection. ${tail}`;
    case 'remove':
      return `Remove ${clean} from this photo and fill the space so it looks natural and matches the surroundings. Change nothing else. ${tail}`;
  }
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
