import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, LogoMark, Screen, Wordmark } from '@/components/ui';
import { Colors, Spacing, Type } from '@/constants/theme';
import { LOOKS } from '@/features/editor/looks';
import { useSession } from '@/lib/session';

const SLIDES = [
  {
    title: 'Your whole photo, any feed.',
    body: 'Fit photos to Instagram, TikTok, YouTube and more without cutting anything off.',
  },
  {
    title: 'Borders, filters and text.',
    // Counted from the real list so this copy can't drift from the app.
    body: `Blur or color borders, ${LOOKS.length} looks and clean captions make every post look finished.`,
  },
  {
    title: 'AI that fills the frame.',
    body: 'AI Expand paints new scenery around your photo, removes or swaps backgrounds and erases what you don’t want.',
  },
];

export default function Onboarding() {
  const [index, setIndex] = useState(0);
  const { completeOnboarding } = useSession();
  const router = useRouter();
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const next = () => {
    if (!last) return setIndex(index + 1);
    completeOnboarding();
    router.replace('/sign-in');
  };

  return (
    <Screen style={styles.wrap}>
      <Wordmark />
      <View style={styles.hero}>
        <LogoMark size={112} />
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>
      <View style={styles.dots} role="img" aria-label={`Step ${index + 1} of ${SLIDES.length}`}>
        {SLIDES.map((s, i) => (
          <View key={s.title} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      <Button label={last ? 'Get started' : 'Next'} onPress={next} />
      <Text style={styles.tagline}>Easy Editing. Extraordinary Results.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'space-between', gap: Spacing.xl },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.lg },
  title: { ...Type.hero, color: Colors.cream, textAlign: 'center', marginTop: Spacing.xl },
  body: { ...Type.body, color: Colors.muted, textAlign: 'center', lineHeight: 24, maxWidth: 360 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.line },
  dotOn: { backgroundColor: Colors.emberHot, width: 22 },
  tagline: { ...Type.small, color: Colors.muted, textAlign: 'center' },
});
