import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { Button, PreviewNote, Screen } from '@/components/ui';
import { GlowLogo } from '@/components/LogoGlow';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { auth, AUTH_FALLBACK_MESSAGE, authErrorMessage, toUsE164, type PhoneConfirmation, type SignInMethod } from '@/lib/auth';
import {
  subscribeToPendingEmailLink,
  takePendingEmailLink,
} from '@/lib/auth/pendingEmailLink';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';

type Mode = 'choose' | 'email' | 'email-sent' | 'email-confirm' | 'reset-sent' | 'phone' | 'phone-code';

const RECAPTCHA_ID = 'recaptcha-container';

// From this window width the form sits in a centered card instead of on the bare page.
const CARD_FROM_WIDTH = 640;

/**
 * Sign-in with Apple, Google, an emailed link or a texted code. When sign-in
 * succeeds the session updates and the router moves on to the editor.
 */
export default function SignIn() {
  const [mode, setMode] = useState<Mode>('choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [pendingEmailLink, setPendingEmailLink] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState<PhoneConfirmation | null>(null);
  const { width } = useWindowDimensions();

  // Opened from an emailed sign-in link (web): finish signing in.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    auth
      .completeEmailLink(window.location.href)
      .then((result) => {
        if (result === 'need-email') setMode('email-confirm');
      })
      .catch((e) => setError(authErrorMessage(e)));
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const acceptLink = (url: string) => {
      setPendingEmailLink(url);
      setEmail('');
      setError(null);
      setMode('email-confirm');
    };
    const unsubscribe = subscribeToPendingEmailLink((url) => {
      takePendingEmailLink();
      acceptLink(url);
    });
    const initialLink = takePendingEmailLink();
    if (initialLink) acceptLink(initialLink);

    return unsubscribe;
  }, []);

  const run = async (task: () => Promise<void>) => {
    setError(null);
    if (isOffline()) {
      setError(offlineMessage('sign-in'));
      return;
    }
    setBusy(true);
    try {
      await task();
    } catch (e) {
      const message = authErrorMessage(e);
      // Only the errors we have no text for are bugs; a wrong code or a closed pop-up is the person's own step.
      if (message === AUTH_FALLBACK_MESSAGE) reportError(e, 'auth');
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const choose = (method: SignInMethod) => {
    setError(null);
    if (method === 'google') return run(() => auth.signInWithGoogle());
    if (method === 'apple') return run(() => auth.signInWithApple());
    setMode(method === 'email' ? 'email' : 'phone');
  };

  const sendLink = () =>
    run(async () => {
      const address = email.trim();
      if (!address.includes('@')) throw Object.assign(new Error('bad email'), { code: 'auth/invalid-email' });
      await auth.sendEmailLink(address);
      setMode('email-sent');
    });

  // The website signs in with an emailed link; the phone apps use a password.
  const usePassword = auth.emailMode === 'password';

  const checkedEmail = () => {
    const address = email.trim();
    if (!address.includes('@')) throw Object.assign(new Error('bad email'), { code: 'auth/invalid-email' });
    return address;
  };

  const signInWithPassword = () =>
    run(async () => {
      const address = checkedEmail();
      if (password.length < 6) throw Object.assign(new Error('weak password'), { code: 'auth/weak-password' });
      await auth.signInWithEmailPassword(address, password);
    });

  const resetPassword = () =>
    run(async () => {
      await auth.sendPasswordReset(checkedEmail());
      setMode('reset-sent');
    });

  const confirmLink = () =>
    run(async () => {
      const link =
        Platform.OS === 'web'
          ? typeof window === 'undefined'
            ? null
            : window.location.href
          : pendingEmailLink;
      if (!link) return;
      const result = await auth.completeEmailLink(link, checkedEmail());
      if (result === 'not-a-link') {
        throw Object.assign(new Error('invalid sign-in link'), { code: 'auth/invalid-action-code' });
      }
      if (result === 'signed-in') setPendingEmailLink(null);
    });

  const sendCode = () =>
    run(async () => {
      const e164 = toUsE164(phone);
      if (!e164) throw Object.assign(new Error('bad phone'), { code: 'auth/invalid-phone-number' });
      setConfirmation(await auth.startPhoneSignIn(e164, RECAPTCHA_ID));
      setMode('phone-code');
    });

  const confirmCode = () => run(async () => confirmation?.confirm(code.trim()));

  const methods: { method: SignInMethod; label: string }[] = [
    { method: 'apple', label: 'Continue with Apple' },
    { method: 'google', label: 'Continue with Google' },
    { method: 'email', label: 'Continue with email' },
    { method: 'phone', label: 'Continue with phone number' },
  ];
  // Apple's rules put Sign in with Apple first on iPhone; elsewhere Google leads.
  const ordered = (Platform.OS === 'ios' ? methods : [methods[1], methods[0], methods[2], methods[3]]).filter(
    (m) => auth.supports[m.method],
  );

  return (
    <Screen scroll style={styles.wrap}>
      <GlowLogo size={26} />
      <View style={[styles.form, width >= CARD_FROM_WIDTH && styles.card]}>
        {/* Always mounted, so a screen reader hears the new step's title and text when the mode changes. */}
        <View style={styles.head} accessibilityLiveRegion="polite">
          <Text style={styles.title} accessibilityRole="header">
            {TITLES[mode]}
          </Text>
          <Text style={styles.body}>
            {mode === 'email' && usePassword
              ? 'Sign in with your email and password. New here? The same step creates your account.'
              : BODIES[mode]}
          </Text>
        </View>

        {mode === 'choose' && (
          <View style={styles.list}>
            {ordered.map(({ method, label }, i) => (
              <Button
                key={method}
                label={label}
                variant={i === 0 ? 'primary' : 'secondary'}
                disabled={busy}
                onPress={() => choose(method)}
              />
            ))}
          </View>
        )}

        {(mode === 'email' || mode === 'email-confirm') && (
          <View style={styles.list}>
            <Field
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoComplete="email"
              label="Email address"
            />
            {usePassword && mode === 'email' ? (
              <>
                <Field
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                  autoComplete="password"
                  label="Password"
                />
                <Button label="Continue" disabled={busy} onPress={signInWithPassword} />
                <Button label="Forgot password?" variant="ghost" disabled={busy} onPress={resetPassword} />
              </>
            ) : (
              <Button
                label={mode === 'email' ? 'Send sign-in link' : 'Sign in'}
                disabled={busy}
                onPress={mode === 'email' ? sendLink : confirmLink}
              />
            )}
            <Button label="Back" variant="ghost" onPress={() => setMode('choose')} />
          </View>
        )}

        {mode === 'reset-sent' && (
          <View style={styles.list}>
            <Button label="Back to sign in" variant="secondary" onPress={() => setMode('email')} />
          </View>
        )}

        {mode === 'email-sent' && (
          <View style={styles.list}>
            <Button label="Use a different email" variant="secondary" onPress={() => setMode('email')} />
          </View>
        )}

        {mode === 'phone' && (
          <View style={styles.list}>
            <Field
              value={phone}
              onChangeText={setPhone}
              placeholder="(555) 123-4567"
              keyboardType="phone-pad"
              autoComplete="tel"
              label="US phone number"
            />
            <Button label="Text me a code" disabled={busy} onPress={sendCode} />
            <Button label="Back" variant="ghost" onPress={() => setMode('choose')} />
          </View>
        )}

        {mode === 'phone-code' && (
          <View style={styles.list}>
            <Field
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              label="6-digit code"
            />
            <Button label="Sign in" disabled={busy || code.trim().length < 6} onPress={confirmCode} />
            <Button label="Send a new code" variant="ghost" onPress={() => setMode('phone')} />
          </View>
        )}

        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>

      {/* Invisible reCAPTCHA for phone sign-in on the web. */}
      <View nativeID={RECAPTCHA_ID} />

      {auth.isPreview ? (
        <PreviewNote>
          Preview build: sign-in on this device isn&apos;t connected to Firebase yet, so every option continues
          without a real account.
        </PreviewNote>
      ) : null}
      <Text style={styles.legal}>
        By continuing you agree to the EZMorph{' '}
        <Link href="/terms" style={styles.legalLink}>
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" style={styles.legalLink}>
          Privacy Policy
        </Link>
        .
      </Text>
    </Screen>
  );
}

const TITLES: Record<Mode, string> = {
  choose: 'Create your account',
  email: 'Continue with email',
  'email-sent': 'Check your email',
  'email-confirm': 'Confirm your email',
  'reset-sent': 'Check your email',
  phone: 'Continue with phone',
  'phone-code': 'Enter your code',
};

const BODIES: Record<Mode, string> = {
  choose: 'Your account keeps your plan and saved styles in sync on Android and the web.',
  email: 'We’ll email you a link that signs you in. No password needed.',
  'email-sent': 'We sent a sign-in link. Open it on this device to continue. It may take a minute to arrive.',
  'email-confirm': 'Enter the email address the sign-in link was sent to.',
  'reset-sent': 'We sent a link to reset your password. Set a new one, then come back and sign in.',
  phone: 'We’ll text you a 6-digit code. Message and data rates may apply.',
  'phone-code': 'Enter the 6-digit code we just texted you.',
};

function Field({
  label,
  ...props
}: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={{ gap: Spacing.xs }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={Colors.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xl },
  form: { gap: Spacing.xl },
  card: {
    backgroundColor: Colors.panel,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: Radius.sheet,
    padding: Spacing.xl,
  },
  head: { gap: Spacing.sm, marginTop: Spacing.lg },
  title: { ...Type.title, color: Colors.cream },
  body: { ...Type.body, color: Colors.muted, lineHeight: 24 },
  list: { gap: Spacing.md },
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
  legal: { ...Type.small, color: Colors.muted, textAlign: 'center', marginTop: 'auto' },
  legalLink: { textDecorationLine: 'underline' },
});
