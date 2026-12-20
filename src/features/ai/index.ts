import { callFunction } from '@/lib/account';

import type { UpscaleFactor } from './upscale';

export { closestAspect } from './aspect';

/** The AI edits that go through `aiEdit` (Gemini). */
export type AiEditOp = 'expand' | 'background' | 'remove' | 'cutout';
/** Every tool in the AI tab. `upscale` runs on Vertex AI through `upscaleImage`. */
export type AiOp = AiEditOp | 'upscale';
/** `limit` and `concurrent` are 0 on Free, where the AI tools are locked. */
export type AiUsage = { used: number; limit: number; concurrent: number };

const NOT_DEPLOYED = 'AI tools aren’t available yet. Please try again later.';

/** This month's AI edits used and allowed, and how many may run at once. */
export function getAiUsage(): Promise<AiUsage> {
  return callFunction<AiUsage>('getAiUsage', {}, NOT_DEPLOYED);
}

/**
 * Sends the photo to the AI for one edit and returns the new picture as base64.
 * `aspect` is the shape the result should have (see `closestAspect`).
 */
export function runAiEdit(args: {
  op: AiEditOp;
  image: string;
  aspect: string;
  prompt?: string;
}): Promise<{ image: string; mimeType: string; used: number; limit: number }> {
  return callFunction('aiEdit', { ...args, mimeType: 'image/jpeg' }, NOT_DEPLOYED);
}

export const REPORT_REASONS = [
  { id: 'sexual', label: 'Sexual or nude' },
  { id: 'harmful', label: 'Violent or harmful' },
  { id: 'misleading', label: 'Fake or misleading' },
  { id: 'rights', label: 'Uses someone’s rights' },
  { id: 'other', label: 'Something else' },
] as const;

/**
 * Reports an offensive or harmful AI result. Sends the tool, the reason and a short note only,
 * never the photo. Google Play requires apps that make AI content to offer this in the app.
 */
export function reportAiResult(args: {
  op: AiOp;
  reason: (typeof REPORT_REASONS)[number]['id'];
  note?: string;
}): Promise<{ received: boolean }> {
  return callFunction('reportAiResult', args, 'Reporting isn’t available yet. Please email support instead.');
}

/**
 * Enlarges the photo 2x, 3x or 4x with Google's Vertex AI upscaler and returns the bigger picture as
 * base64. `width` and `height` are the photo's size in pixels. It takes one AI edit from the allowance.
 */
export function upscalePhoto(args: {
  image: string;
  width: number;
  height: number;
  factor: UpscaleFactor;
}): Promise<{ image: string; mimeType: string; used: number; limit: number }> {
  return callFunction('upscaleImage', { ...args, mimeType: 'image/jpeg' }, 'Enlarging photos isn’t available yet. Please try again later.');
}
