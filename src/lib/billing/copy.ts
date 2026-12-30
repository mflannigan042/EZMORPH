import { TIERS, priceOf, unitOf, type Period, type PlanChoice } from '../../constants/plans.ts';
import { changeKind } from './customerInfo.ts';
import type { Entitlement, PlanId } from './types.ts';

/**
 * The words on the plans screen that depend on the plan, the date and the platform. Kept free of React
 * so the dates and the store wording can be unit-tested. Every paid plan is a monthly or yearly subscription
 * with no free trial, so the first charge is always today.
 */
export type PaywallPlatform = 'web' | 'android' | 'ios';

/** Release 1 is the web app and Google Play. Add iPhone here when the iPhone app ships (release 2). */
export const AVAILABLE_ON = 'Works on Android and the web';

/** `from` plus `months` calendar months, keeping the day (or the last day of a shorter month: Jan 31 + 1 = Feb 28). */
export function addMonths(from: Date, months: number): Date {
  const target = new Date(from.getFullYear(), from.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(from.getDate(), lastDay));
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/**
 * What the user is charged and when, shown above the buy button so the first charge is never a
 * surprise. `headline` is the one line to read; `detail` says what happens next.
 */
export function firstCharge({ plan, period }: PlanChoice, now: Date): { headline: string; detail: string } {
  return {
    headline: `${priceOf(plan, period)} charged today, ${formatDate(now)}.`,
    detail: `${TIERS[plan].name} renews on ${formatDate(addMonths(now, period === 'yearly' ? 12 : 1))}, and every ${unitOf(period)} after, until you cancel.`,
  };
}

/** The small print under the buy button. Phones name their own store; the web names Stripe. */
export function termsFor({ plan, period }: PlanChoice, platform: PaywallPlatform): string {
  const price = `${priceOf(plan, period)} per ${unitOf(period)}`;
  if (platform === 'web') {
    return `${price} plus any applicable tax. Renews automatically until canceled. No free trial. Cancel anytime in Settings. Secure checkout by Stripe.`;
  }
  const store = platform === 'ios' ? 'your Apple ID' : 'your Google Play account';
  const cancel =
    platform === 'ios'
      ? 'Cancel anytime in your Apple ID subscription settings, or from Settings in this app.'
      : 'Cancel anytime in Google Play (profile picture, Payments & subscriptions, Subscriptions), or from Settings in this app.';
  return `${price}, charged to ${store}. Renews automatically until canceled. No free trial. ${cancel}`;
}

/**
 * When the plan was bought somewhere other than where the user is now, says where to cancel or change it,
 * because the manage button only opens the store or portal that matches this device.
 */
export function manageNote(entitlement: Entitlement, platform: PaywallPlatform): string | null {
  if (!entitlement.pro) return null;
  if (platform === 'web' && entitlement.source === 'play_store')
    return 'This plan was bought in Google Play. To cancel or change it, open Google Play on your Android phone.';
  if (platform !== 'web' && entitlement.source === 'stripe')
    return 'This plan was bought on the website. To cancel or change it, sign in at ezmorph.app and open Settings.';
  return null;
}

/** What switching from one paid plan to another does, shown under the Switch button before the store's own sheet opens. */
export function changeNote(from: PlanId, to: PlanId, period: Period, renewsAt: number | null): string {
  const date = renewsAt ? formatDate(new Date(renewsAt)) : 'your next renewal';
  if (changeKind(from, to) === 'upgrade') {
    return `Pay the difference for the rest of this ${unitOf(period)} now. ${TIERS[to].name} renews on ${date} at ${priceOf(to, period)}.`;
  }
  return `Starts on ${date}, when your current ${unitOf(period)} ends. You keep ${TIERS[from].name} until then.`;
}

/** The message after a plan change went through. */
export function changeDone(result: 'changed' | 'scheduled', from: PlanId, to: PlanId, period: Period, renewsAt: number | null): string {
  if (result === 'changed') return `You’re on ${TIERS[to].name} now.`;
  const date = renewsAt ? formatDate(new Date(renewsAt)) : 'your next renewal';
  return `Done. You keep ${TIERS[from].name} until ${date}, then ${TIERS[to].name} starts at ${priceOf(to, period)} a ${unitOf(period)}.`;
}
