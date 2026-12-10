import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useSession } from '@/lib/session';

/**
 * Plans and prices from the PRD. On release these labels come from RevenueCat
 * offerings so each store shows its own localized price.
 */
const PLANS = [
  { id: 'monthly', name: 'Monthly', price: '$9.99 / month', note: 'Free for 3 days, then $9.99 every month', badge: '3-day free trial' },
  { id: 'yearly', name: 'Yearly', price: '$80 / year', note: 'Works out to $6.67 a month', badge: 'Save 33%' },
  { id: 'lifetime', name: 'Lifetime', price: '$150 once', note: 'Pay once, keep Pro forever', badge: 'Best value' },
] as const;

type PlanId = (typeof PLANS)[number]['id'];

const PERKS = [
  'Every size, border, filter and font',
  'AI Expand, background swap and object removal',
  'Exports up to 4K with no watermark',
  'Works on iPhone, Android and the web',
];

export default function Paywall() {
  const [plan, setPlan] = useState<PlanId>('monthly');
  const { startTrial, signOut } = useSession();
  const router = useRouter();

  const buy = async () => {
    await startTrial();
    router.replace('/editor');
  };

  const cta = plan === 'monthly' ? 'Start 3-day free trial' : plan === 'yearly' ? 'Get Yearly' : 'Get Lifetime';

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

      <Button label={cta} onPress={buy} />
      <Text style={styles.terms}>
        {plan === 'monthly'
          ? 'Free for 3 days, then $9.99 per month. Renews automatically until canceled. Cancel anytime in your App Store or Google Play settings at least 24 hours before the trial ends.'
          : plan === 'yearly'
            ? '$80 per year. Renews automatically until canceled. Cancel anytime in your App Store or Google Play settings.'
            : 'One-time purchase of $150. No subscription.'}
      </Text>
      <View style={styles.links}>
        <Button label="Restore purchases" variant="ghost" onPress={buy} />
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>
      <PreviewNote>
        Preview build: payments aren&apos;t connected to RevenueCat yet, so every option unlocks Pro without charging.
      </PreviewNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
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
  planOn: { borderColor: Colors.emberHot, backgroundColor: '#1F2420' },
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
