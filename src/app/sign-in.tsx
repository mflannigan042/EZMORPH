import { useRouter } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button, PreviewNote, Screen, Wordmark } from '@/components/ui';
import { Colors, Spacing, Type } from '@/constants/theme';
import { useSession, type SignInMethod } from '@/lib/session';

const METHODS: { method: SignInMethod; label: string }[] = [
  { method: 'apple', label: 'Continue with Apple' },
  { method: 'google', label: 'Continue with Google' },
  { method: 'email', label: 'Continue with email' },
  { method: 'phone', label: 'Continue with phone number' },
];

export default function SignIn() {
  const { signIn } = useSession();
  const router = useRouter();

  const go = async (method: SignInMethod) => {
    await signIn(method);
    router.replace('/paywall');
  };

  // Apple's rules put Sign in with Apple first on iPhone; elsewhere Google leads.
  const ordered = Platform.OS === 'ios' ? METHODS : [METHODS[1], METHODS[0], METHODS[2], METHODS[3]];

  return (
    <Screen style={styles.wrap}>
      <Wordmark />
      <View style={styles.head}>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.body}>
          Your account keeps your plan and saved styles in sync on iPhone, Android and the web.
        </Text>
      </View>
      <View style={styles.list}>
        {ordered.map(({ method, label }, i) => (
          <Button key={method} label={label} variant={i === 0 ? 'primary' : 'secondary'} onPress={() => go(method)} />
        ))}
      </View>
      <PreviewNote>
        Preview build: sign-in isn&apos;t connected to Firebase yet, so every option continues without a real account.
      </PreviewNote>
      <Text style={styles.legal}>By continuing you agree to the EZMorph Terms of Use and Privacy Policy.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xl },
  head: { gap: Spacing.sm, marginTop: Spacing.xxl },
  title: { ...Type.title, color: Colors.cream },
  body: { ...Type.body, color: Colors.muted, lineHeight: 22 },
  list: { gap: Spacing.md },
  legal: { ...Type.small, color: Colors.muted, textAlign: 'center', marginTop: 'auto' },
});
