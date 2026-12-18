import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';

const logoMark = require('@/assets/images/logo-mark.png');

/** Full-height screen on the brand background, centered to a readable width. */
export function Screen({
  children,
  scroll = false,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const inner = (
    <View role="main" style={[styles.inner, style]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      {scroll ? <ScrollView contentContainerStyle={styles.scroll}>{inner}</ScrollView> : inner}
    </SafeAreaView>
  );
}

/** Logo mark plus the EZMorph wordmark. */
export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel="EZMorph">
      <Image source={logoMark} aria-hidden style={{ width: size * 1.25, height: size }} contentFit="contain" />
      <Text style={[styles.word, { fontSize: size }]}>
        <Text style={{ color: Colors.emberHot }}>EZ</Text>Morph
      </Text>
    </View>
  );
}

export function LogoMark({ size = 96 }: { size?: number }) {
  return <Image source={logoMark} aria-hidden style={{ width: size * 1.25, height: size }} contentFit="contain" />;
}

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, variant = 'primary', icon, style, disabled, ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.45 },
        style,
      ]}
      {...rest}>
      {icon}
      <Text style={[styles.buttonText, variant === 'primary' && { color: Colors.onEmber }]}>{label}</Text>
    </Pressable>
  );
}

/** Small selectable pill used for presets, tabs and options. */
export function Chip({
  label,
  selected,
  onPress,
  sublabel,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  sublabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      // react-native-web drops accessibilityState, so say "pressed" in ARIA for browsers and screen readers.
      {...(Platform.OS === 'web' ? ({ 'aria-pressed': selected } as object) : null)}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, style]}>
      <Text style={[styles.chipText, selected && { color: Colors.cream }]}>{label}</Text>
      {sublabel ? <Text style={styles.chipSub}>{sublabel}</Text> : null}
    </Pressable>
  );
}

/**
 * A row of chips. Native apps scroll it sideways with the bar hidden. A wide
 * web page wraps it, since a mouse wheel can't scroll a row and the tail goes
 * unseen. A narrow web page scrolls it with the bar showing, so wrapping
 * doesn't push the rest of the panel off screen.
 */
const WRAP_FROM_WIDTH = 640;

export function ChipRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const web = Platform.OS === 'web';
  if (web && width >= WRAP_FROM_WIDTH) return <View style={[styles.chipRow, style]}>{children}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={web} contentContainerStyle={[styles.chipRow, style]}>
      {children}
    </ScrollView>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

/** A visible note that a feature still runs in preview mode. */
export function PreviewNote({ children }: { children: ReactNode }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  scroll: { flexGrow: 1 },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  word: { color: Colors.cream, fontWeight: '700', letterSpacing: -0.3 },
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  buttonPrimary: { backgroundColor: Colors.emberHot },
  buttonSecondary: { backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonText: { color: Colors.cream, fontSize: 16, fontWeight: '700' },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { borderColor: Colors.ember, backgroundColor: Colors.selected },
  chipText: { color: Colors.muted, fontSize: 13, fontWeight: '700' },
  chipSub: { color: Colors.muted, fontSize: 10, marginTop: 2, fontVariant: ['tabular-nums'] },
  label: { ...Type.label, color: Colors.muted, textTransform: 'uppercase', marginBottom: Spacing.sm },
  note: {
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  noteText: { color: Colors.muted, fontSize: 13, lineHeight: 18 },
});
