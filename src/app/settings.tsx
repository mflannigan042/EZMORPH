import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { AppFrame } from '@/components/layout/AppFrame';
import { LegalLinks } from '@/components/legal';
import { Button, Chip, ChipRow, Label, PreviewNote, Screen } from '@/components/ui';
import { priceOf, unitOf } from '@/constants/plans';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { getAiUsage, type AiUsage } from '@/features/ai';
import { EXPORT_FORMATS, FORMAT_ORDER, type ExportFormat } from '@/features/editor/exportFormat';
import {
  countLocalProjects,
  deleteLocalData,
  readDefaultFormat,
  writeDefaultFormat,
} from '@/features/settings/localData';
import { analyticsAvailable, setAnalyticsConsent, useAnalyticsConsent } from '@/lib/analytics';
import { billing, type Entitlement } from '@/lib/billing';
import { manageNote, renewalNote } from '@/lib/billing/copy';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
import { useSession } from '@/lib/session';

const IS_WEB = Platform.OS === 'web';

function day(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** One line that explains what happens next with the user's plan. */
function planDetail(e: Entitlement, tierName: string): string {
  if (!e.pro) return 'Core editing and small batches. A paid plan adds the AI tools, every filter and border, and bigger batches.';
  if (e.status === 'preview') return 'Preview unlock (not charged)';
  if (e.status === 'past_due') return `Your last payment didn’t go through. Update your card to keep ${tierName}.`;
  if (e.endsAt) return `Canceled. ${tierName} stays on until ${day(e.endsAt)}.`;
  return renewalNote(e) ?? 'Active';
}

export default function Settings() {
  const { user, isPaid, tier, entitlement, manageSubscription, cancelPlan, restorePurchases, signOut } = useSession();
  const router = useRouter();
  const [opening, setOpening] = useState<'manage' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [format, setFormat] = useState<ExportFormat>(readDefaultFormat);
  const [restoring, setRestoring] = useState(false);
  const [restoreNote, setRestoreNote] = useState<{ text: string; error: boolean } | null>(null);
  // null = still counting. `confirmClear` shows the Delete / Keep step; `cleared` the result.
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const owner = user?.id ?? null;
  const analyticsConsent = useAnalyticsConsent();

  useEffect(() => {
    getAiUsage()
      .then(setUsage)
      .catch(() => setUsage(null));
  }, []);

  useEffect(() => {
    if (!owner) return;
    countLocalProjects(owner)
      .then(setProjectCount)
      .catch(() => setProjectCount(null));
  }, [owner]);

  const chooseFormat = (next: ExportFormat) => {
    setFormat(next);
    writeDefaultFormat(next);
  };

  const restore = async () => {
    setRestoreNote(null);
    if (isOffline()) {
      setRestoreNote({ text: offlineMessage('restore'), error: true });
      return;
    }
    setRestoring(true);
    try {
      const result = await restorePurchases();
      setRestoreNote(
        result === 'restored'
          ? { text: 'Your purchase is active on this account.', error: false }
          : {
              text: 'No purchase found on this account. If you paid with another account, sign out and sign in with that one.',
              error: false,
            },
      );
    } catch (err) {
      reportError(err, 'billing', { step: 'restore' });
      setRestoreNote({ text: 'Couldn’t check your purchases. Check your connection and try again.', error: true });
    } finally {
      setRestoring(false);
    }
  };

  const clearLocal = async () => {
    if (!owner) return;
    setClearError(null);
    setClearing(true);
    try {
      const removed = await deleteLocalData(owner);
      setFormat(readDefaultFormat());
      setProjectCount(0);
      setConfirmClear(false);
      setCleared(
        removed === 0
          ? 'Nothing was saved on this device. Preferences are back to their defaults.'
          : `Deleted ${removed} saved ${removed === 1 ? 'project' : 'projects'} from this device. Preferences are back to their defaults.`,
      );
    } catch {
      setClearError('Couldn’t delete everything. Please try again.');
    } finally {
      setClearing(false);
    }
  };

  const openPlan = async (page: 'manage' | 'cancel') => {
    setError(null);
    if (isOffline()) {
      setError(offlineMessage('manage'));
      return;
    }
    setOpening(page);
    try {
      await (page === 'cancel' ? cancelPlan() : manageSubscription());
      // On the web the page is leaving for Stripe; on a phone the store opens beside the app.
      if (!IS_WEB) setOpening(null);
    } catch (err) {
      reportError(err, 'billing', { step: page });
      setError('Couldn’t open subscription settings. Please try again.');
      setOpening(null);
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
          <Text style={styles.value}>{isPaid ? `${tier.name} · ${priceOf(tier.id, entitlement.period ?? 'monthly')} a ${unitOf(entitlement.period ?? 'monthly')}` : 'Free'}</Text>
          <Text style={styles.sub}>{planDetail(entitlement, tier.name)}</Text>
          {isPaid && usage ? (
            <Text style={styles.sub}>
              AI edits this month: {usage.used} of {usage.limit}.
            </Text>
          ) : null}
        </View>

        {!isPaid && <Button label="See paid plans" variant="secondary" onPress={() => router.push('/paywall')} />}
        {billing.canManage(entitlement) && (
          <>
            {IS_WEB && !entitlement.endsAt && (
              <Button
                label={opening === 'cancel' ? 'Opening…' : 'Cancel plan'}
                variant="secondary"
                onPress={() => openPlan('cancel')}
                disabled={opening !== null}
              />
            )}
            <Button
              label={opening === 'manage' ? 'Opening…' : IS_WEB ? 'Change plan or card' : 'Manage subscription'}
              variant="secondary"
              onPress={() => openPlan('manage')}
              disabled={opening !== null}
            />
          </>
        )}
        {manageNote(entitlement, IS_WEB ? 'web' : 'android') && (
          <Text style={styles.sub}>{manageNote(entitlement, IS_WEB ? 'web' : 'android')}</Text>
        )}
        {error && (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        )}

        {!IS_WEB && (
          <View>
            <Button
              label={restoring ? 'Checking…' : 'Restore purchases'}
              variant="secondary"
              onPress={restore}
              disabled={restoring}
            />
            {restoreNote && (
              <Text style={[styles.note, restoreNote.error && { color: Colors.danger }]} accessibilityRole="alert">
                {restoreNote.text}
              </Text>
            )}
          </View>
        )}

        <View style={styles.card}>
          <Label>Default export format</Label>
          <ChipRow>
            {FORMAT_ORDER.map((f) => (
              <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => chooseFormat(f)} />
            ))}
          </ChipRow>
          <Text style={styles.sub}>
            New edits start with this format. You can still change it for any export in Compress.
          </Text>
        </View>

        {analyticsAvailable && (
          <View style={styles.card}>
            <Label>Usage statistics</Label>
            <ChipRow>
              <Chip label="Allow" selected={analyticsConsent === 'granted'} onPress={() => setAnalyticsConsent('granted')} />
              <Chip label="Don’t allow" selected={analyticsConsent === 'denied'} onPress={() => setAnalyticsConsent('denied')} />
            </ChipRow>
            <Text style={styles.sub}>
              Anonymous counts of which tools get used, like how many exports finish. Never your photos, and never tied to your
              account.
            </Text>
          </View>
        )}
        <Text style={styles.sub}>
          Crash reports are always on. They hold no photos, names or contact details, but they do include your account ID.
        </Text>

        <View style={styles.card}>
          <Label>Data on this device</Label>
          <Text style={styles.sub}>
            Saved projects and their original photos stay on this device and are never uploaded.
            {projectCount === null ? '' : ` You have ${projectCount} saved ${projectCount === 1 ? 'project' : 'projects'}.`}
          </Text>
          {confirmClear ? (
            <View style={styles.confirm}>
              <Text style={styles.sub}>
                This removes every saved project and original photo and resets your preferences on this device. Photos
                you already exported stay where you saved them. Your account and plan aren’t affected. This can’t be
                undone.
              </Text>
              <View style={styles.confirmRow}>
                <Button label={clearing ? 'Deleting…' : 'Delete'} variant="secondary" onPress={clearLocal} disabled={clearing} />
                <Button label="Keep" variant="ghost" onPress={() => setConfirmClear(false)} disabled={clearing} />
              </View>
              {clearError && (
                <Text style={styles.error} accessibilityRole="alert">
                  {clearError}
                </Text>
              )}
            </View>
          ) : (
            <Button
              label="Delete local data"
              variant="ghost"
              onPress={() => {
                setCleared(null);
                setConfirmClear(true);
              }}
              disabled={!owner}
            />
          )}
          {cleared && !confirmClear && <Text style={styles.sub}>{cleared}</Text>}
        </View>

        <Button label="Sign out" variant="secondary" onPress={signOut} />
        <Button label="Delete account" variant="ghost" onPress={() => router.push('/delete-account')} />
        <LegalLinks />
        {billing.isPreview ? (
          <PreviewNote>Preview build: no RevenueCat key is set, so plans are simulated here and never charged.</PreviewNote>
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
  value: { color: Colors.cream, fontSize: 18, fontWeight: '700' },
  sub: { color: Colors.muted, fontSize: 15, marginTop: 4 },
  error: { ...Type.small, color: Colors.danger },
  note: { ...Type.small, color: Colors.muted, textAlign: 'center', marginTop: Spacing.sm },
  confirm: { gap: Spacing.sm, marginTop: Spacing.sm },
  confirmRow: { flexDirection: 'row', gap: Spacing.sm },
});
