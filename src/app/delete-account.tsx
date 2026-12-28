import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { LegalLinks } from '@/components/legal';
import { PageHead } from '@/components/PageHead';
import { GlowLogo } from '@/components/LogoGlow';
import { Button, Screen } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/constants/legal';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { deleteAllProjects } from '@/features/projects/store';
import { AccountError, deleteAccount } from '@/lib/account';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
import { useSession } from '@/lib/session';

const CONFIRM_WORD = 'DELETE';

/**
 * Public account deletion page. Apple and Google require deletion inside the
 * app, and Google Play also needs a web address for it: this route is both.
 * Signed-in users of any plan (or none) can reach it.
 */
export default function DeleteAccount() {
  const { user, entitlement } = useSession();
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onDelete = async () => {
    setError(null);
    if (isOffline()) {
      setError(offlineMessage('account'));
      return;
    }
    setBusy(true);
    const uid = user?.id;
    try {
      await deleteAccount();
      // Saved projects live only on this device; remove them along with the account.
      if (uid) await deleteAllProjects(uid).catch(() => {});
      setDeleted(true);
    } catch (err) {
      if (!(err instanceof AccountError)) reportError(err, 'auth', { step: 'delete-account' });
      setError(err instanceof AccountError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (deleted) {
    return (
      <Screen style={styles.wrap}>
        <PageHead path="/delete-account" />
        <GlowLogo size={20} flat />
        <Text style={styles.title}>Your account is deleted</Text>
        <Text style={styles.body}>
          Your EZMorph account and its records have been removed, along with projects saved on this device, and any website subscription was canceled. If you
          had a subscription through the App Store or Google Play, cancel it in your store settings.
        </Text>
        <Button label="Done" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const webSubscription =
    entitlement.source === 'stripe' && entitlement.pro && !entitlement.endsAt;

  return (
    <Screen scroll style={styles.wrap}>
      <PageHead path="/delete-account" />
      <View style={styles.top}>
        <GlowLogo size={18} flat />
        <IconButton icon="close" label="Close" onPress={close} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        Delete your account
      </Text>

      {!user ? (
        <>
          <Text style={styles.body}>
            Sign in to the account you want to delete, then choose Delete account in Settings or at the bottom of the
            plans screen.
          </Text>
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
          <Text style={styles.body}>
            Can’t sign in? Email{' '}
            <Text style={styles.link} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
              {SUPPORT_EMAIL}
            </Text>{' '}
            from the address on your account and we’ll delete it for you within 30 days.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            This permanently deletes the EZMorph account for{' '}
            <Text style={styles.strong}>{user.email ?? user.phone ?? 'this sign-in'}</Text>. It can’t be undone.
          </Text>
          <View style={styles.card}>
            <Bullet>Your sign-in, plan and AI usage records are deleted.</Bullet>
            {webSubscription ? (
              <Bullet>Your website subscription is canceled right away, with no further charges.</Bullet>
            ) : null}
            <Bullet>
              Subscriptions bought through the App Store or Google Play are not canceled by this. Cancel them in your
              store settings to stop being charged.
            </Bullet>
            <Bullet>Photos you saved to your device stay on your device.</Bullet>
          </View>

          <View style={{ gap: Spacing.xs }}>
            <Text style={styles.fieldLabel}>Type {CONFIRM_WORD} to confirm</Text>
            <TextInput
              accessibilityLabel={`Type ${CONFIRM_WORD} to confirm`}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder={CONFIRM_WORD}
              placeholderTextColor={Colors.muted}
              style={styles.input}
              value={typed}
              onChangeText={setTyped}
              editable={!busy}
            />
          </View>
          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          <DangerButton
            label={busy ? 'Deleting…' : 'Delete my account'}
            onPress={onDelete}
            disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD}
          />
          <Button label="Keep my account" variant="ghost" onPress={close} disabled={busy} />
        </>
      )}
      <LegalLinks />
    </Screen>
  );
}

/** Solid red, not the orange gradient: the one destructive action on the page. */
function DangerButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.danger, pressed && { opacity: 0.85 }, disabled && { opacity: 0.45 }]}>
      <Text style={styles.dangerText}>{label}</Text>
    </Pressable>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={[styles.body, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...Type.title, color: Colors.cream, marginTop: Spacing.md },
  body: { ...Type.body, color: Colors.cream, opacity: 0.9, lineHeight: 25 },
  strong: { fontWeight: '700', opacity: 1 },
  link: { color: Colors.cream, textDecorationLine: 'underline' },
  card: {
    gap: Spacing.sm,
    backgroundColor: Colors.panel,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: Radius.tile,
    padding: Spacing.lg,
  },
  bulletRow: { flexDirection: 'row', gap: Spacing.sm },
  bulletDot: { ...Type.body, color: Colors.muted, lineHeight: 25 },
  fieldLabel: { ...Type.small, color: Colors.muted },
  input: {
    minHeight: 52,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.muted,
    backgroundColor: Colors.raised,
    color: Colors.cream,
    paddingHorizontal: Spacing.lg,
    fontSize: 17,
  },
  error: { color: Colors.danger, fontSize: 16, lineHeight: 23 },
  danger: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.danger,
  },
  dangerText: { color: Colors.onEmber, fontSize: 17, fontWeight: '700' },
});
