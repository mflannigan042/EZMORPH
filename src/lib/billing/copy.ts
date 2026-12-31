import { OWNER_NAME, SELLER_ADDRESS } from '../../constants/legal.ts';
import { TIERS, priceOf, tierFor, unitOf, type Period, type PlanChoice } from '../../constants/plans.ts';
import { changeKind } from './customerInfo.ts';
import type { Entitlement, PlanId } from './types.ts';

/**
 * The words on the plans screen that depend on the plan, the date and the platform. Kept free of React
 * so the dates and the store wording can be unit-tested. Every paid plan is a monthly or yearly subscription
 * with no free trial, so the first charge is always at checkout.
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

/** One line of the renewal box: a bold start, then the sentence. */
export type RenewalLine = { lead?: string; text: string };

const REFUNDS: Record<PaywallPlatform, string> = {
  web: 'We generally don’t refund unused time or a change of mind. See section 3 of the Terms.',
  android: 'Google Play decides refunds under its own policy. We generally don’t refund unused time or a change of mind. See section 3 of the Terms.',
  ios: 'Apple decides refunds under its own policy. We generally don’t refund unused time or a change of mind. See section 3 of the Terms.',
};
const CANCEL_IN: Record<PaywallPlatform, string> = {
  web: 'in Settings with Cancel plan',
  android: 'in Google Play, or from Settings in this app',
  ios: 'in your Apple ID subscription settings, or from Settings in this app',
};
const PAID_THROUGH: Record<PaywallPlatform, string> = { web: 'Link', android: 'Google Play', ios: 'Apple' };

/**
 * The box above the buy button, and the sentence next to the tick. US renewal laws want the price, how often, how to
 * cancel, the minimum commitment and the refund rules in one place, right by the button, and a yes to exactly that.
 * Changing any word here needs a new PLAN_CONSENT_VERSION (src/constants/agreements.ts).
 */
export function renewalTerms(
  { plan, period }: PlanChoice,
  now: Date,
  platform: PaywallPlatform,
): { headline: string; lines: RenewalLine[]; consent: string } {
  const { name, aiEditsPerMonth } = TIERS[plan];
  const unit = unitOf(period);
  const price = `${priceOf(plan, period)} plus tax`;
  const renews = formatDate(addMonths(now, period === 'yearly' ? 12 : 1));
  const web = platform === 'web';
  const seller = ['Sold by ' + OWNER_NAME, 'EZMorph', SELLER_ADDRESS].filter(Boolean).join(', ');
  return {
    headline: `${name}, billed ${period}: ${price}`,
    lines: [
      {
        lead: 'Renews automatically.',
        text: `You pay ${price} when you complete ${web ? 'checkout' : 'the purchase'}, and again every ${unit} from ${renews}, until you cancel.${web ? ' Checkout shows the total with tax.' : ''}`,
      },
      { lead: 'Minimum commitment:', text: `one ${unit}.` },
      {
        lead: 'Cancel anytime',
        text: `${CANCEL_IN[platform]}. Cancel before ${renews} to avoid the next charge. You keep ${name} until the end of the period you paid for.`,
      },
      { lead: 'Refunds.', text: REFUNDS[platform] },
      {
        lead: 'AI edits.',
        text: `${aiEditsPerMonth} a month. Unused edits don’t carry over. A daily limit shared by all customers can pause the AI tools.`,
      },
      { lead: 'Price changes.', text: 'You pay a higher price only if you agree to it.' },
      {
        text: `${seller}, to customers in the United States only.${web ? ' If your billing address is in another country, we cancel the plan and refund you in full.' : ''} Payment is processed by ${PAID_THROUGH[platform]}.`,
      },
    ],
    consent: `I agree that ${name} renews automatically every ${unit} at ${price} until I cancel, and I agree to the `,
  };
}

/** What happens next with a plan that renews: "Pro renews on January 31, 2027 for $12.99 plus tax. …" */
export function renewalNote(e: Entitlement): string | null {
  if (!e.pro || !e.renewsAt || e.endsAt) return null;
  const { id, name } = tierFor(e);
  return `${name} renews on ${formatDate(new Date(e.renewsAt))} for ${priceOf(id, e.period ?? 'monthly')} plus tax. Cancel anytime and keep ${name} until then.`;
}

/** Why a purchase that was paid for gave no plan: it came from outside the United States (functions/src/saleRules.ts). */
export const REFUSED_COUNTRY = 'refused_country';
export const REFUSED_NOTE =
  'We only sell paid plans in the United States for now, and your billing address is in another country. We canceled the plan and are refunding the full amount. Your free account still works.';

/**
 * What deleting the account does to the plan, said before the button. `keepUntil` is set when canceling instead would let
 * the person keep what they paid for.
 */
export function deleteWarning(e: Entitlement): { text: string; keepUntil: string | null } | null {
  if (!e.pro) return null;
  const { name } = tierFor(e);
  if (e.source !== 'stripe') {
    if (e.source === 'preview') return null;
    const store = e.source === 'app_store' ? 'Apple' : 'Google Play';
    return { text: `Your ${name} plan was bought through ${store} and is not canceled by this. Cancel it in your ${store} subscription settings to stop being charged.`, keepUntil: null };
  }
  const paidUntil = e.endsAt ?? e.renewsAt;
  if (e.status === 'past_due' || !paidUntil) return { text: `Your ${name} plan will end now, with no further charges.`, keepUntil: null };
  const day = formatDate(new Date(paidUntil));
  return {
    text: `Your ${name} plan will end now. You paid for it until ${day}. Deleting your account ends it today, and the rest is not automatically refunded.`,
    // A plan that is already canceled stays on until that day by itself.
    keepUntil: e.endsAt ? null : day,
  };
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
