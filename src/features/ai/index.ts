import { callFunction } from '@/lib/account';

export { closestAspect } from './aspect';

export type AiOp = 'expand' | 'background' | 'remove';
export type AiUsage = { used: number; limit: number };

const NOT_DEPLOYED = 'AI tools aren’t available yet. Please try again later.';

/** This month's AI edits used and allowed. */
export function getAiUsage(): Promise<AiUsage> {
  return callFunction<AiUsage>('getAiUsage', {}, NOT_DEPLOYED);
}

/**
 * Sends the photo to the AI for one edit and returns the new picture as base64.
 * `aspect` is the shape the result should have (see `closestAspect`).
 */
export function runAiEdit(args: {
  op: AiOp;
  image: string;
  aspect: string;
  prompt?: string;
}): Promise<{ image: string; mimeType: string; used: number; limit: number }> {
  return callFunction('aiEdit', { ...args, mimeType: 'image/jpeg' }, NOT_DEPLOYED);
}
