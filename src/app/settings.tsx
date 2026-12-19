import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { AppFrame } from '@/components/layout/AppFrame';
import { LegalLinks } from '@/components/legal';
import { Button, Label, PreviewNote, Screen } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { getAiUsage, type AiUsage } from '@/features/ai';
import { billing, type Entitlement } from '@/lib/billing';
import { useSession } from '@/lib/session';

const PLAN_NAMES = { monthly: 'Monthly', yearly: 'Yearly', lifetime: 'Lifetime' } as const;

function day(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** One line that explains what happens next with the user's plan. */
function planDetail(e: Entitlement): string {
  if (!e.pro) return 'No active plan';
  if (e.plan === 'lifetime') return 'Paid once. No renewals or subscription.';
  if (e.status === 'preview') return 'Preview unlock (not charged)';
  if (e.status === 'past_due') return 'Your last payment didn’t go through. Update your card to keep Pro.';
  if (e.endsAt) return `Canceled. Pro stays on until ${day(e.endsAt)}.`;
  if (e.trialEndsAt) return `Free trial ends ${day(e.trialEndsAt)}, then renews automatically.`;
  if (e.renewsAt) return `Renews ${day(e.renewsAt)}`;
  return 'Active';
}

export default function Settings() {
  const { user, isPro, entitlement, manageSubscription, signOut } = useSession();
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<AiUsage | null>(null);

  useEffect(() => {
    getAiUsage()
      .then(setUsage)
      .catch(() => setUsage(null));
  }, []);

  const manage = async () => {
    setError(null);
    setOpening(true);
    try {
      await manageSubscription();
    } catch {
      setError('Couldn’t open subscription settings. Please try again.');
      setOpening(false);
    }
  };

  return (
    <AppFrame active="settings">
      <Screen scroll style={styles.wrap}>
        <View style={styles.row}>
          <IconButton icon="close" label="Done" onPress={() => router.back()} />
          <Text style={styles.title} accessibilityRole="header">
            Settings
          </Text>
        </View>

        <View style={styles.card}>
          <Label>Account</Label>
          <Text style={styles.value}>{user?.displayName ?? user?.email ?? user?.phone ?? 'Not signed in'}</Text>
          <Text style={styles.sub}>Signed in with {user?.method ?? '-'}</Text>
        </View>

        <View style={styles.card}>
          <Label>Plan</Label>
          <Text style={styles.value}>
            {isPro ? `EZMorph Pro${entitlement.plan ? ` · ${PLAN_NAMES[entitlement.plan]}` : ''}` : 'No plan'}
          </Text>
          <Text style={styles.sub}>{planDetail(entitlement)}</Text>
          {usage ? <Text style={styles.sub}>AI edits this month: {usage.used} of {usage.limit}</Text> : null}
        </View>

        {billing.canManage(entitlement) && (
          <Button
            label={opening ? 'Opening…' : 'Manage subscription'}
            variant="secondary"
            onPress={manage}
            disabled={opening}
          />
        )}
        {error && <Text style={styles.error}>{error}</Text>}

        <Button label="Sign out" variant="secondary" onPress={signOut} />
        <Button label="Delete account" variant="ghost" onPress={() => router.push('/delete-account')} />
        <LegalLinks />
        {billing.isPreview ? (
          <PreviewNote>Preview build: plans on phones connect to the store once the store accounts exist.</PreviewNote>
        ) : null}
      </Screen>
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  title: { ...Type.title, color: Colors.cream },
  card: {
    backgroundColor: Colors.panel,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: Radius.tile,
    padding: Spacing.lg,
  },
  value: { color: Colors.cream, fontSize: 17, fontWeight: '700' },
  sub: { color: Colors.muted, fontSize: 13, marginTop: 4 },
  error: { ...Type.small, color: Colors.danger },
});
