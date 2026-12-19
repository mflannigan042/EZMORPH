import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { LegalLinks } from '@/components/legal';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { billing, billingErrorMessage, type PlanId } from '@/lib/billing';
import { useSession } from '@/lib/session';

const IS_WEB = Platform.OS === 'web';

/**
 * Plans and prices from the PRD. On web they match the Stripe prices
 * (lookup keys ezmorph_monthly, ezmorph_yearly, ezmorph_lifetime). On phones
 * these labels will come from RevenueCat offerings so each store shows its
 * own localized price.
 */
type PlanRow = { id: PlanId; name: string; price: string; note: string; badge: string };

const PLANS: readonly PlanRow[] = [
  { id: 'monthly', name: 'Monthly', price: '$9.99 / month', note: 'Free for 3 days, then $9.99 every month', badge: '3-day free trial' },
  { id: 'yearly', name: 'Yearly', price: '$80 / year', note: 'Works out to $6.67 a month', badge: 'Save 33%' },
  { id: 'lifetime', name: 'Lifetime', price: '$150 once', note: 'Pay once, no subscription', badge: 'Best value' },
];

const PERKS = [
  'Every size, border, filter and font',
  'AI Expand, background swap and object removal',
  'Exports up to 4K with no watermark',
  'Works on iPhone, Android and the web',
];

// The product, tool by tool. Counts match the limits in the design spec.
const TOOLS: { icon: IconName; name: string; note: string }[] = [
  { icon: 'resize', name: 'Resize', note: 'Any platform size' },
  { icon: 'compress', name: 'Compress', note: 'Hit a file size' },
  { icon: 'upscale', name: 'Upscale', note: '2× to 4×' },
  { icon: 'sparkles', name: 'AI edits', note: 'Expand, swap, erase' },
  { icon: 'batch', name: 'Batch', note: 'Up to 50 photos' },
  { icon: 'collage', name: 'Collage', note: '2 to 9 photos' },
];

export default function Paywall() {
  const [plan, setPlan] = useState<PlanId>('monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { purchase, signOut } = useSession();
  const router = useRouter();
  const { checkout } = useLocalSearchParams<{ checkout?: string }>();
  const confirming = checkout === 'success';
  const slow = useSlowFlag(confirming, 20_000);

  const buy = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await purchase(plan);
      // On web the browser is now leaving for Stripe Checkout; keep the button busy.
      if (result === 'unlocked') router.replace('/home');
    } catch (err) {
      setError(billingErrorMessage(err));
      setBusy(false);
    }
  };

  const cta = busy
    ? 'Opening secure checkout…'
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
        <ActivityIndicator color={Colors.emberHot} size="large" />
        <Text style={styles.title} accessibilityRole="header">
          Confirming your purchase…
        </Text>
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
      <Text style={styles.title} accessibilityRole="header">
        Unlock EZMorph Pro
      </Text>
      <View style={styles.tools}>
        {TOOLS.map((t) => (
          <View key={t.name} style={styles.tool}>
            <Icon name={t.icon} size={24} />
            <Text style={styles.toolName}>{t.name}</Text>
            <Text style={styles.toolNote}>{t.note}</Text>
          </View>
        ))}
      </View>
      <View style={styles.perks}>
        {PERKS.map((p) => (
          <Text key={p} style={styles.perk}>
            <Text style={{ color: Colors.cream }}>{'✓  '}</Text>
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
              aria-checked={on}
              disabled={busy}
              onPress={() => setPlan(p.id)}
              style={[styles.plan, on && styles.planOn]}>
              <View style={[styles.radio, on && styles.radioOn]}>
                {on ? <Icon name="check" size={16} color={Colors.cream} /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.planName, on && styles.onSelected]}>{p.name}</Text>
                <Text style={[styles.planNote, on && styles.onSelected]}>{p.note}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.badge}>{p.badge}</Text>
                <Text style={[styles.price, on && styles.onSelected]}>{p.price}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {checkout === 'canceled' && !error && (
        <Text style={styles.info}>Checkout canceled. You haven’t been charged.</Text>
      )}
      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <PrimaryButton label={cta} onPress={buy} disabled={busy} />
      <Text style={styles.terms}>{termsFor(plan)}</Text>
      <View style={styles.links}>
        {!IS_WEB && <Button label="Restore purchases" variant="ghost" onPress={buy} />}
        <Button label="Sign out" variant="ghost" onPress={signOut} />
        <Button label="Delete account" variant="ghost" onPress={() => router.push('/delete-account')} />
      </View>
      <LegalLinks />
      {billing.isPreview ? (
        <PreviewNote>
          Preview build: payments aren&apos;t connected to RevenueCat yet, so every option unlocks Pro without charging.
        </PreviewNote>
      ) : (
        <PreviewNote>
          Test mode: checkout runs in Stripe&apos;s sandbox. Pay with card 4242 4242 4242 4242, any future date and any
          CVC. No real money moves.
        </PreviewNote>
      )}
    </Screen>
  );
}

function termsFor(plan: PlanId): string {
  if (IS_WEB) {
    if (plan === 'monthly')
      return 'New subscribers get 3 days free, then $9.99 per month plus any applicable tax. Renews automatically until canceled. Cancel anytime in Settings before the trial ends and you won’t be charged. Secure checkout by Stripe.';
    if (plan === 'yearly')
      return '$80 per year plus any applicable tax. Renews automatically until canceled. Cancel anytime in Settings. Secure checkout by Stripe.';
    return 'One-time payment of $150 plus any applicable tax. No subscription. Secure checkout by Stripe.';
  }
  if (plan === 'monthly')
    return 'Free for 3 days, then $9.99 per month. Renews automatically until canceled. Cancel anytime in your App Store or Google Play settings at least 24 hours before the trial ends.';
  if (plan === 'yearly')
    return '$80 per year. Renews automatically until canceled. Cancel anytime in your App Store or Google Play settings.';
  return 'One-time purchase of $150. No subscription.';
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
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tool: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 96,
    minHeight: 96,
    padding: Spacing.md,
    borderRadius: Radius.tile,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
    gap: 2,
  },
  toolName: { color: Colors.cream, fontSize: 15, fontWeight: '700', marginTop: Spacing.xs },
  toolNote: { color: Colors.muted, fontSize: 12, lineHeight: 16 },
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
  planOn: { borderColor: Colors.chipOn, backgroundColor: Colors.chipOn },
  onSelected: { color: Colors.onChipOn },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: Colors.onChipOn, backgroundColor: Colors.onChipOn },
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
  terms: { ...Type.small, color: Colors.muted, textAlign: 'center', lineHeight: 18 },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
});
