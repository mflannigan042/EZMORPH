import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AgreeBox } from '@/components/AgreeBox';
import { GlowLogo } from '@/components/LogoGlow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Button, Screen } from '@/components/ui';
import { Colors, Spacing, Type } from '@/constants/theme';
import { useSession } from '@/lib/session';

/**
 * For someone signed in whose agreement we don't have: an account from before the box existed, or new wording. The rest of
 * the app opens once they agree. Deleting the account and signing out stay possible without agreeing.
 */
export default function Agree() {
  const { agreeToTerms, signOut } = useSession();
  const router = useRouter();
  const [ticked, setTicked] = useState(false);
  return (
    <Screen scroll style={styles.wrap}>
      <GlowLogo size={26} />
      <Text style={styles.title} accessibilityRole="header">
        One thing before you continue
      </Text>
      <Text style={styles.body}>EZMorph is for people aged 18 and older. Please confirm your age and agree to our Terms to use your account.</Text>
      <AgreeBox checked={ticked} onChange={setTicked} />
      <PrimaryButton label="Continue" onPress={agreeToTerms} disabled={!ticked} />
      <Button label="Sign out" variant="ghost" onPress={signOut} />
      <Button label="Delete account" variant="ghost" onPress={() => router.push('/delete-account')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  title: { ...Type.title, color: Colors.cream, marginTop: Spacing.lg },
  body: { ...Type.body, color: Colors.muted, lineHeight: 24 },
});
