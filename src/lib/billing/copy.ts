import type { Entitlement, PlanId } from './types.ts';

/**
 * The words on the paywall that depend on the plan, the date and the platform. Kept free of React
 * so the dates and the store wording can be unit-tested.
 */
export type PaywallPlatform = 'web' | 'android' | 'ios';

export const TRIAL_DAYS = 3;

/** Release 1 is the web app and Google Play. Add iPhone here when the iPhone app ships (release 2). */
export const PERKS = [
  'Every size, border, filter and font',
  'AI Expand, background removal, background swap and object removal',
  'Exports up to 4K with no watermark',
  'Works on Android and the web',
] as const;

/** `from` plus whole calendar days in the user's time zone (a day is a day across clock changes). */
export function addDays(from: Date, days: number): Date {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
}

export function addYears(from: Date, years: number): Date {
  return new Date(from.getFullYear() + years, from.getMonth(), from.getDate());
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/**
 * What the user is charged and when, shown above the buy button so the first charge is never a
 * surprise. `headline` is the one line to read; `detail` says what happens next.
 */
export function firstCharge(plan: PlanId, now: Date): { headline: string; detail: string } {
  const today = formatDate(now);
  if (plan === 'monthly') {
    const first = formatDate(addDays(now, TRIAL_DAYS));
    return {
      headline: `$0 today. First charge of $9.99 on ${first}.`,
      detail: `Your ${TRIAL_DAYS}-day free trial starts now. Cancel before ${first} and you won’t be charged. The free trial is for first-time subscribers; if you’ve subscribed before, $9.99 is charged today.`,
    };
  }
  if (plan === 'yearly') {
    return {
      headline: `$80 charged today, ${today}.`,
      detail: `Renews on ${formatDate(addYears(now, 1))}, and every year after, until you cancel.`,
    };
  }
  return { headline: `$150 charged today, ${today}.`, detail: 'One payment. No renewals and no subscription.' };
}

/** The small print under the buy button. Phones name their own store; the web names Stripe. */
export function termsFor(plan: PlanId, platform: PaywallPlatform): string {
  if (platform === 'web') {
    if (plan === 'monthly')
      return 'New subscribers get 3 days free, then $9.99 per month plus any applicable tax. Renews automatically until canceled. Cancel anytime in Settings before the trial ends and you won’t be charged. Secure checkout by Stripe.';
    if (plan === 'yearly')
      return '$80 per year plus any applicable tax. Renews automatically until canceled. Cancel anytime in Settings. Secure checkout by Stripe.';
    return 'One-time payment of $150 plus any applicable tax. No subscription. Secure checkout by Stripe.';
  }

  const store = platform === 'ios' ? 'your Apple ID' : 'your Google Play account';
  if (plan === 'lifetime') return `One-time purchase of $150, charged to ${store}. No subscription.`;
  const cancel =
    platform === 'ios'
      ? 'Cancel anytime in your Apple ID subscription settings, or from Settings in this app.'
      : 'Cancel anytime in Google Play (profile picture, Payments & subscriptions, Subscriptions), or from Settings in this app.';
  if (plan === 'monthly')
    return `Free for 3 days, then $9.99 per month, charged to ${store}. Renews automatically until canceled. ${cancel} Cancel before the trial ends and you won’t be charged.`;
  return `$80 per year, charged to ${store}. Renews automatically until canceled. ${cancel}`;
}

/**
 * When the plan was bought somewhere other than where the user is now, says where to cancel it,
 * because the manage button only opens the store or portal that matches this device.
 */
export function manageNote(entitlement: Entitlement, platform: PaywallPlatform): string | null {
  if (!entitlement.pro || entitlement.plan === 'lifetime') return null;
  if (platform === 'web' && entitlement.source === 'play_store')
    return 'This plan was bought in Google Play. To cancel or change it, open Google Play on your Android phone.';
  if (platform !== 'web' && entitlement.source === 'stripe')
    return 'This plan was bought on the website. To cancel or change it, sign in at ezmorph.app and open Settings.';
  return null;
}
