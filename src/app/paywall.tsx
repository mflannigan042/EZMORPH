import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { LegalLinks } from '@/components/legal';
import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { track } from '@/lib/analytics';
import { billing, billingErrorMessage, type PlanId } from '@/lib/billing';
import { PERKS, firstCharge, termsFor, type PaywallPlatform } from '@/lib/billing/copy';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
import { useSession } from '@/lib/session';
import { useReducedMotion } from '@/lib/useReducedMotion';

const IS_WEB = Platform.OS === 'web';
const PLATFORM: PaywallPlatform = IS_WEB ? 'web' : Platform.OS === 'ios' ? 'ios' : 'android';

/**
 * Plans and prices from the PRD. On web they match the Stripe prices
 * (lookup keys ezmorph_monthly, ezmorph_yearly, ezmorph_lifetime) and the
 * Google Play products with the same IDs. The launch market is US only, so the
 * prices are fixed here.
 */
type PlanRow = { id: PlanId; name: string; price: string; note: string; badge: string };

const PLANS: readonly PlanRow[] = [
  { id: 'monthly', name: 'Monthly', price: '$9.99 / month', note: 'Free for 3 days, then $9.99 every month', badge: '3-day free trial' },
  { id: 'yearly', name: 'Yearly', price: '$80 / year', note: 'Works out to $6.67 a month', badge: 'Save 33%' },
  { id: 'lifetime', name: 'Lifetime', price: '$150 once', note: 'Pay once, no subscription', badge: 'Best value' },
];

export default function Paywall() {
  const [plan, setPlan] = useState<PlanId>('monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { purchase, restorePurchases, signOut } = useSession();
  const router = useRouter();
  const { checkout } = useLocalSearchParams<{ checkout?: string }>();
  const confirming = checkout === 'success';
  const slow = useSlowFlag(confirming, 20_000);

  // Counts the plans screen being shown, not the "confirming your purchase" screen after checkout.
  useEffect(() => {
    if (!confirming) track('paywall_view');
  }, [confirming]);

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
      if (result === 'unlocked') router.replace('/editor');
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
      // When Pro is found the session guard moves on to the editor by itself.
      if (result === 'none')
        setNotice('No purchase found on this account. If you paid with another account, sign out and sign in with that one.');
    } catch (err) {
      reportError(err, 'billing', { step: 'restore' });
      setError('Couldn’t check your purchases. Check your connection and try again.');
    } finally {
      setRestoring(false);
    }
  };

  const charge = useMemo(() => firstCharge(plan, new Date()), [plan]);

  const cta = busy
    ? IS_WEB
      ? 'Opening secure checkout…'
      : 'Opening the store…'
    : plan === 'monthly'
      ? 'Start 3-day free trial'
      : plan === 'yearly'
        ? 'Get Yearly'
        : 'Get Lifetime';

  if (confirming) {
    // Back from Stripe Checkout. The webhook unlocks Pro within a few seconds,
    // and the session guard then moves the user on to the editor.
    return (
      <Screen style={styles.confirm}>
        <Wordmark />
        <ActivityIndicator color={Colors.emberHot} size="large" animating={!reduceMotion} hidesWhenStopped={false} />
        <Text style={styles.title}>Confirming your purchase…</Text>
        <Text style={styles.confirmNote}>
          {slow
            ? 'This is taking longer than usual. Your payment is safe; reload this page in a minute. If Pro still isn’t unlocked, contact support.'
            : 'This only takes a few seconds.'}
        </Text>
        {slow && <Button label="Back to plans" variant="ghost" onPress={() => router.replace('/paywall')} />}
      </Screen>
    );
  }

  return (
    <Screen scroll style={styles.wrap}>
      <Wordmark />
      <Text style={styles.title}>Unlock EZMorph Pro</Text>
      <View style={styles.perks}>
        {PERKS.map((p) => (
          <Text key={p} style={styles.perk}>
            <Text style={{ color: Colors.emberHot }}>{'✓  '}</Text>
            {p}
          </Text>
        ))}
      </View>

      <View style={styles.plans} accessibilityRole="radiogroup">
        {PLANS.map((p) => {
          const on = p.id === plan;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              disabled={busy}
              onPress={() => setPlan(p.id)}
              style={[styles.plan, on && styles.planOn]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.planName}>{p.name}</Text>
                <Text style={styles.planNote}>{p.note}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.badge}>{p.badge}</Text>
                <Text style={styles.price}>{p.price}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.charge}>
        <Text style={styles.chargeHead}>{charge.headline}</Text>
        <Text style={styles.chargeDetail}>{charge.detail}</Text>
      </View>

      {notice && !error && <Text style={styles.info}>{notice}</Text>}
      {checkout === 'canceled' && !error && !notice && (
        <Text style={styles.info}>Checkout canceled. You haven’t been charged.</Text>
      )}
      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Button label={cta} onPress={buy} disabled={busy} />
      <Text style={styles.terms}>{termsFor(plan, PLATFORM)}</Text>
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
          Preview build: payments aren&apos;t connected to RevenueCat yet, so every option unlocks Pro without charging.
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
  title: { ...Type.hero, color: Colors.cream, marginTop: Spacing.lg },
  perks: { gap: Spacing.sm },
  perk: { ...Type.body, color: Colors.cream },
  plans: { gap: Spacing.md, marginTop: Spacing.sm },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  planOn: { borderColor: Colors.emberHot, backgroundColor: Colors.planSelected },
  planName: { color: Colors.cream, fontSize: 17, fontWeight: '700' },
  planNote: { color: Colors.muted, fontSize: 13 },
  badge: {
    color: Colors.onEmber,
    backgroundColor: Colors.ember,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  price: { color: Colors.cream, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  charge: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  chargeHead: { color: Colors.cream, fontSize: 15, fontWeight: '700' },
  chargeDetail: { ...Type.small, color: Colors.muted, lineHeight: 18 },
  terms: { ...Type.small, color: Colors.muted, textAlign: 'center', lineHeight: 18 },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
});
