import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { auth, authErrorMessage, toUsE164, type PhoneConfirmation, type SignInMethod } from '@/lib/auth';

type Mode = 'choose' | 'email' | 'email-sent' | 'email-confirm' | 'phone' | 'phone-code';

const RECAPTCHA_ID = 'recaptcha-container';

/**
 * Sign-in with Apple, Google, an emailed link or a texted code. When sign-in
 * succeeds the session updates and the router moves on to the paywall.
 */
export default function SignIn() {
  const [mode, setMode] = useState<Mode>('choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState<PhoneConfirmation | null>(null);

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

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(authErrorMessage(e));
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

  const confirmLink = () =>
    run(async () => {
      if (typeof window === 'undefined') return;
      await auth.completeEmailLink(window.location.href, email.trim());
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
      <Wordmark />
      <View style={styles.head}>
        <Text style={styles.title}>{TITLES[mode]}</Text>
        <Text style={styles.body}>{BODIES[mode]}</Text>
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
          <Button
            label={mode === 'email' ? 'Send sign-in link' : 'Sign in'}
            disabled={busy}
            onPress={mode === 'email' ? sendLink : confirmLink}
          />
          <Button label="Back" variant="ghost" onPress={() => setMode('choose')} />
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

      {/* Invisible reCAPTCHA for phone sign-in on the web. */}
      <View nativeID={RECAPTCHA_ID} />

      {auth.isPreview ? (
        <PreviewNote>
          Preview build: sign-in on this device isn&apos;t connected to Firebase yet, so every option continues
          without a real account.
        </PreviewNote>
      ) : null}
      <Text style={styles.legal}>By continuing you agree to the EZMorph Terms of Use and Privacy Policy.</Text>
    </Screen>
  );
}

const TITLES: Record<Mode, string> = {
  choose: 'Create your account',
  email: 'Continue with email',
  'email-sent': 'Check your email',
  'email-confirm': 'Confirm your email',
  phone: 'Continue with phone',
  'phone-code': 'Enter your code',
};

const BODIES: Record<Mode, string> = {
  choose: 'Your account keeps your plan and saved styles in sync on iPhone, Android and the web.',
  email: 'We’ll email you a link that signs you in. No password needed.',
  'email-sent': 'We sent a sign-in link. Open it on this device to continue. It may take a minute to arrive.',
  'email-confirm': 'Enter the email address the sign-in link was sent to.',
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
  head: { gap: Spacing.sm, marginTop: Spacing.xxl },
  title: { ...Type.title, color: Colors.cream },
  body: { ...Type.body, color: Colors.muted, lineHeight: 22 },
  list: { gap: Spacing.md },
  fieldLabel: { ...Type.small, color: Colors.muted },
  input: {
    minHeight: 52,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
    color: Colors.cream,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  error: { color: Colors.danger, fontSize: 14, lineHeight: 20 },
  legal: { ...Type.small, color: Colors.muted, textAlign: 'center', marginTop: 'auto' },
});
