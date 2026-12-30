import { choiceId, parseChoice, type PlanChoice } from '@/constants/plans';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

/**
 * The paid plan picked in onboarding. Buying needs an account, so it waits on this device until the person has signed
 * in; then the plans screen opens with it chosen, once. Nothing is bought until they press the button there.
 */
const KEY = 'ezmorph.wantedPlan';

export const readWantedPlan = (): PlanChoice | null => parseChoice(readLocal(KEY));
export const writeWantedPlan = (choice: PlanChoice): void => writeLocal(KEY, choiceId(choice));
export const clearWantedPlan = (): void => removeLocal(KEY);
