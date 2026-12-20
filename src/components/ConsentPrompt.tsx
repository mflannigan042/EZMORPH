import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { Colors, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { analyticsAvailable, setAnalyticsConsent, useAnalyticsConsent } from '@/lib/analytics';

/**
 * Asks once whether EZMorph may count which tools get used. The two answers are the same size and
 * style on purpose (PRD FR-18): saying no must be as easy as saying yes. Nothing is sent until
 * "Allow". It only appears when usage statistics are set up in this build, and it can be changed
 * later in Settings.
 */
export function ConsentPrompt() {
  const consent = useAnalyticsConsent();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  if (!analyticsAvailable || consent !== null) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom + Spacing.md }]}>
      <View role="dialog" aria-label="Usage statistics" style={styles.card}>
        <Text style={styles.title}>Help improve EZMorph?</Text>
        <Text style={styles.body}>
          Allow anonymous counts of which tools get used, like how many exports finish. Never your photos, and never tied to your
          account. You can change this anytime in Settings.
        </Text>
        <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={styles.link}>
          <Text style={styles.linkText}>Read the Privacy Policy</Text>
        </Pressable>
        <View style={styles.row}>
          <Button label="Allow" variant="secondary" style={styles.choice} onPress={() => setAnalyticsConsent('granted')} />
          <Button label="No thanks" variant="secondary" style={styles.choice} onPress={() => setAnalyticsConsent('denied')} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: Spacing.lg, zIndex: 10 },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth,
    backgroundColor: Colors.panel,
    borderColor: Colors.control,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  title: { ...Type.title, fontSize: 18, color: Colors.cream },
  body: { ...Type.small, color: Colors.muted, lineHeight: 19 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { ...Type.small, color: Colors.glow, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', gap: Spacing.md },
  choice: { flex: 1 },
});
