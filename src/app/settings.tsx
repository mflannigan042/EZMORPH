import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Label, PreviewNote, Screen } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useSession } from '@/lib/session';

export default function Settings() {
  const { user, isPro, signOut } = useSession();
  const router = useRouter();

  return (
    <Screen scroll style={styles.wrap}>
      <View style={styles.row}>
        <Text style={styles.title}>Settings</Text>
        <Button label="Done" variant="ghost" onPress={() => router.back()} />
      </View>

      <View style={styles.card}>
        <Label>Account</Label>
        <Text style={styles.value}>{user?.displayName ?? user?.email ?? user?.phone ?? 'Not signed in'}</Text>
        <Text style={styles.sub}>Signed in with {user?.method ?? '-'}</Text>
      </View>

      <View style={styles.card}>
        <Label>Plan</Label>
        <Text style={styles.value}>{isPro ? 'EZMorph Pro' : 'No plan'}</Text>
        <Text style={styles.sub}>AI edits this month: 0 of 60</Text>
      </View>

      <Button label="Sign out" variant="secondary" onPress={signOut} />
      <Button label="Delete account" variant="ghost" disabled />
      <PreviewNote>
        Preview build: plan details, AI usage and account deletion connect to RevenueCat and Firebase in later steps.
      </PreviewNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...Type.title, color: Colors.cream },
  card: {
    backgroundColor: Colors.panel,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  value: { color: Colors.cream, fontSize: 17, fontWeight: '700' },
  sub: { color: Colors.muted, fontSize: 13, marginTop: 4 },
});
