import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LegalLinks } from '@/components/legal';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { HoverPressable } from '@/components/HoverPressable';
import { PLAN_IDS, TIERS, formatPrice, priceOf } from '@/constants/plans';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { selectionGlow } from '@/components/gradient';
import { track } from '@/lib/analytics';
import { billing, billingErrorMessage, type PlanId } from '@/lib/billing';
import {
  changeDone,
  changeNote,
  firstCharge,
  formatDate,
  manageNote,
  termsFor,
  type PaywallPlatform,
} from '@/lib/billing/copy';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
import { useSession } from '@/lib/session';
import { useReducedMotion } from '@/lib/useReducedMotion';

const IS_WEB = Platform.OS === 'web';
const PLATFORM: PaywallPlatform = IS_WEB ? 'web' : Platform.OS === 'ios' ? 'ios' : 'android';

/**
 * The plans screen. Free needs no purchase; the three paid plans are monthly subscriptions with no trial.
 * Names, prices and limits come from `src/constants/plans.ts`. On web the prices are Stripe prices with the
 * lookup keys ezmorph_pro_monthly, ezmorph_ultimate_monthly and ezmorph_max_monthly; on Android they are Google
 * Play products of the same names behind RevenueCat packages called pro, ultimate and max. The launch market is
 * US only, so the prices are fixed in the app.
 *
 * The route is still /paywall because Stripe Checkout returns people to it.
 */
export default function Paywall() {
  const [plan, setPlan] = useState<PlanId>('pro');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [changing, setChanging] = useState<PlanId | null>(null);
  const { purchase, changePlan, restorePurchases, manageSubscription, signOut, entitlement, tier, isPaid } =
    useSession();
  const router = useRouter();
  const { checkout } = useLocalSearchParams<{ checkout?: string }>();
  const confirming = checkout === 'success';
  const slow = useSlowFlag(confirming, 20_000);

  // Counts the plans screen being shown, not the "confirming your purchase" screen after checkout.
  useEffect(() => {
    if (!confirming) track('paywall_view');
  }, [confirming]);

  // Back from Stripe Checkout: the webhook turns the plan on within a few seconds, then Home opens.
  useEffect(() => {
    if (confirming && isPaid) router.replace('/home');
  }, [confirming, isPaid, router]);

  /** Leaves the plans screen: back where the person came from, or Home when this was the first screen. */
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const buy = async () => {
    setError(null);
    if (isOffline()) {
      setError(offlineMessage('purchase'));
      return;
    }
    setBusy(true);
    track('checkout_start', { plan });
    try {
      const result = await purchase(plan);
      // On web the browser is now leaving for Stripe Checkout; keep the button busy.
      if (result === 'unlocked') router.replace('/home');
      // The user closed the store's sheet. Nothing was charged and nothing went wrong.
      if (result === 'canceled') setBusy(false);
    } catch (err) {
      reportError(err, 'billing', { step: 'purchase' });
      setError(billingErrorMessage(err));
      setBusy(false);
    }
  };

  const restore = async () => {
    setError(null);
    setNotice(null);
    if (isOffline()) {
      setError(offlineMessage('restore'));
      return;
    }
    setRestoring(true);
    try {
      const result = await restorePurchases();
      if (result === 'restored') router.replace('/home');
      else
        setNotice(
          'No purchase found on this account. If you paid with another account, sign out and sign in with that one.',
        );
    } catch (err) {
      reportError(err, 'billing', { step: 'restore' });
      setError('Couldn’t check your purchases. Check your connection and try again.');
    } finally {
      setRestoring(false);
    }
  };

  /** Android: moves a paid user to another plan through Google Play. The store's own sheet confirms the price. */
  const change = async (to: PlanId) => {
    const from = entitlement.plan;
    if (!from) return;
    setError(null);
    setNotice(null);
    if (isOffline()) {
      setError(offlineMessage('purchase'));
      return;
    }
    setChanging(to);
    try {
      const result = await changePlan(to);
      if (result !== 'canceled') setNotice(changeDone(result, from, to, entitlement.renewsAt));
    } catch (err) {
      reportError(err, 'billing', { step: 'change-plan' });
      setError(billingErrorMessage(err));
    } finally {
      setChanging(null);
    }
  };

  const charge = useMemo(() => firstCharge(plan, new Date()), [plan]);

  const cta = busy
    ? IS_WEB
      ? 'Opening secure checkout…'
      : 'Opening the store…'
    : `Get ${TIERS[plan].name} for ${priceOf(plan)}/month`;

  const manageFailed = () => setError('Couldn’t open your subscription. Please try again.');
  const manage = () =>
    manageSubscription().catch((err) => {
      reportError(err, 'billing', { step: 'manage' });
      manageFailed();
    });

  /** One live region, mounted from the first render, so a screen reader hears a note or an error when it appears. */
  const status = (extra?: string | null) => {
    const info = !error ? (notice ?? extra) : null;
    const empty = !info && !error;
    return (
      <View role="status" aria-live="polite" style={empty ? styles.statusEmpty : undefined}>
        {info ? <Text style={styles.info}>{info}</Text> : null}
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>
    );
  };

  if (confirming) {
    // Back from Stripe Checkout. The webhook turns the plan on within a few seconds, and the effect above
    // then opens Home.
    return (
      <Screen style={styles.confirm}>
        <Wordmark />
        <ActivityIndicator color={Colors.emberHot} size="large" animating={!reduceMotion} hidesWhenStopped={false} />
        <Text style={styles.title} accessibilityRole="header">
          Confirming your purchase…
        </Text>
        <View role="status" aria-live="polite">
          <Text style={styles.confirmNote}>
            {slow
              ? 'This is taking longer than usual. Your payment is safe; reload this page in a minute. If your plan still isn’t on, contact support.'
              : 'This only takes a few seconds.'}
          </Text>
        </View>
        {slow && <Button label="Back to plans" variant="ghost" onPress={() => router.replace('/paywall')} />}
      </Screen>
    );
  }

  // Already on a paid plan: show it and where to change it. A second purchase would double-bill.
  if (isPaid) {
    const note = manageNote(entitlement, PLATFORM);
    const when = entitlement.endsAt
      ? `Ends ${formatDate(new Date(entitlement.endsAt))}. It won’t renew.`
      : entitlement.renewsAt
        ? `Renews ${formatDate(new Date(entitlement.renewsAt))}.`
        : null;
    const canChange = billing.canChangePlan(entitlement) && !!entitlement.plan;
    return (
      <Screen scroll style={styles.wrap}>
        <Wordmark />
        <Text style={styles.title} accessibilityRole="header">
          Your plan
        </Text>
        <View style={[styles.plan, styles.planOn]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.planName, styles.onSelected]}>{tier.name}</Text>
            <Text style={[styles.planNote, styles.onSelected]}>{tier.tagline}</Text>
            {when && <Text style={[styles.planNote, styles.onSelected]}>{when}</Text>}
          </View>
          <Text style={[styles.price, styles.onSelected]}>{priceOf(tier.id)} / month</Text>
        </View>
        <View style={styles.perks}>
          {tier.perks.map((p) => (
            <Text key={p} style={styles.perk}>
              <Text style={{ color: Colors.cream }}>{'✓  '}</Text>
              {p}
            </Text>
          ))}
        </View>
        <Text style={styles.info}>
          {note ??
            (canChange
              ? 'Switch plans below, or open Manage subscription to cancel.'
              : 'To upgrade, downgrade or cancel, open Manage subscription. Changes take effect on the store’s schedule.')}
        </Text>
        {canChange && entitlement.plan && (
          <View style={styles.plans}>
            <Text style={styles.planName} accessibilityRole="header">
              Change plan
            </Text>
            {PLAN_IDS.filter((id) => id !== entitlement.plan).map((id) => (
              <View key={id} style={[styles.plan, styles.planStack]}>
                <Text style={styles.planName}>
                  {TIERS[id].name} · {priceOf(id)} / month
                </Text>
                <Text style={styles.planNote}>{TIERS[id].tagline}</Text>
                <Text style={styles.planNote}>{changeNote(entitlement.plan as PlanId, id, entitlement.renewsAt)}</Text>
                <Button
                  label={changing === id ? 'Opening Google Play…' : `Switch to ${TIERS[id].name}`}
                  variant="secondary"
                  disabled={changing !== null}
                  onPress={() => change(id)}
                />
              </View>
            ))}
          </View>
        )}
        {status()}
        {billing.canManage(entitlement) && <PrimaryButton label="Manage subscription" onPress={manage} />}
        <Button label="Back to editing" variant="ghost" onPress={leave} />
      </Screen>
    );
  }

  const chosen = TIERS[plan];
  return (
    <Screen scroll style={styles.wrap}>
      <Wordmark />
      <Text style={styles.title} accessibilityRole="header">
        Choose your plan
      </Text>
      <Text style={styles.info}>
        You’re on Free: every editing tool, plus batch resize and convert. A paid plan adds the AI tools.
      </Text>

      <View style={styles.plans} accessibilityRole="radiogroup">
        {PLAN_IDS.map((id) => {
          const t = TIERS[id];
          const on = id === plan;
          return (
            <HoverPressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              disabled={busy}
              hoverGlowRadius={!on ? Radius.tile : undefined}
              onPress={() => setPlan(id)}
              style={[styles.plan, on && styles.planOn]}>
              <View style={[styles.radio, on && styles.radioOn]}>
                {on ? <Icon name="check" size={16} color={Colors.onChipOn} /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.planName, on && styles.onSelected]}>{t.name}</Text>
                <Text style={[styles.planNote, on && styles.onSelected]}>{t.tagline}</Text>
              </View>
              <Text style={[styles.price, on && styles.onSelected]}>{formatPrice(t.priceCents)} / month</Text>
            </HoverPressable>
          );
        })}
      </View>

      <View style={styles.perks}>
        {chosen.perks.map((p) => (
          <Text key={p} style={styles.perk}>
            <Text style={{ color: Colors.cream }}>{'✓  '}</Text>
            {p}
          </Text>
        ))}
      </View>

      <View style={styles.charge}>
        <Text style={styles.chargeHead}>{charge.headline}</Text>
        <Text style={styles.chargeDetail}>{charge.detail}</Text>
      </View>

      {status(checkout === 'canceled' ? 'Checkout canceled. You haven’t been charged.' : null)}
      <PrimaryButton label={cta} onPress={buy} disabled={busy} />
      <Text style={styles.terms}>{termsFor(plan, PLATFORM)}</Text>
      <Button label="Continue with Free" variant="ghost" onPress={leave} disabled={busy} />
      <View style={styles.links}>
        {!IS_WEB && (
          <Button
            label={restoring ? 'Checking…' : 'Restore purchases'}
            variant="ghost"
            onPress={restore}
            disabled={busy || restoring}
          />
        )}
        <Button label="Sign out" variant="ghost" onPress={signOut} />
        <Button label="Delete account" variant="ghost" onPress={() => router.push('/delete-account')} />
      </View>
      <LegalLinks />
      {billing.isPreview ? (
        <PreviewNote>
          Preview build: payments aren&apos;t connected to RevenueCat yet, so every plan unlocks without charging.
        </PreviewNote>
      ) : IS_WEB ? (
        <PreviewNote>
          Test mode: checkout runs in Stripe&apos;s sandbox. Pay with card 4242 4242 4242 4242, any future date and any
          CVC. No real money moves.
        </PreviewNote>
      ) : null}
    </Screen>
  );
}

/** True once `active` has stayed true for `afterMs`. */
function useSlowFlag(active: boolean, afterMs: number): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setSlow(true), afterMs);
    return () => clearTimeout(t);
  }, [active, afterMs]);
  return active && slow;
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  confirm: { gap: Spacing.lg, alignItems: 'center', justifyContent: 'center' },
  confirmNote: { ...Type.body, color: Colors.muted, textAlign: 'center', maxWidth: 420 },
  info: { ...Type.small, color: Colors.muted, textAlign: 'center' },
  error: { ...Type.small, color: Colors.danger, textAlign: 'center' },
  // The live region is always mounted; while it is empty, a negative margin cancels the gap it would add.
  statusEmpty: { marginTop: -Spacing.lg },
  title: { ...Type.hero, color: Colors.cream, marginTop: Spacing.lg },
  perks: { gap: Spacing.sm },
  perk: { ...Type.body, color: Colors.cream },
  plans: { gap: Spacing.md, marginTop: Spacing.sm },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    minHeight: 72,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  planStack: { flexDirection: 'column', alignItems: 'stretch', gap: Spacing.xs },
  planOn: { ...selectionGlow, borderColor: Colors.chipOn, backgroundColor: Colors.raised },
  onSelected: { color: Colors.cream },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: Colors.chipOn, backgroundColor: Colors.chipOn },
  planName: { color: Colors.cream, fontSize: 17, fontWeight: '700' },
  planNote: { color: Colors.muted, fontSize: 13 },
  price: { color: Colors.cream, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  charge: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  chargeHead: { color: Colors.cream, fontSize: 15, fontWeight: '700' },
  chargeDetail: { ...Type.small, color: Colors.muted, lineHeight: 18 },
  terms: { ...Type.small, color: Colors.muted, textAlign: 'center', lineHeight: 18 },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
});
