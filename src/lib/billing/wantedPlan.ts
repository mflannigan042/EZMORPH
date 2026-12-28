import { isPlanId, type PlanId } from '@/constants/plans';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

/**
 * The paid plan picked in onboarding. Buying needs an account, so it waits on this device until the person has signed
 * in; then the plans screen opens with it chosen, once. Nothing is bought until they press the button there.
 */
const KEY = 'ezmorph.wantedPlan';

export function readWantedPlan(): PlanId | null {
  const id = readLocal(KEY);
  return isPlanId(id) ? id : null;
}

export const writeWantedPlan = (plan: PlanId): void => writeLocal(KEY, plan);
export const clearWantedPlan = (): void => removeLocal(KEY);
