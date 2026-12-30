import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  Platform,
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

import { pressedProps } from './a11y';
import './focusRing';
import { emberGradient, selectionGlow } from './gradient';
import { GlowOverlay } from './GlowOverlay';
import { HoverPressable } from './HoverPressable';
import { PremiumMark, premiumLabel } from './PremiumMark';
import { steady } from './steady';

const logoMark = require('@/assets/images/logo-mark.png');

/**
 * Full-height screen on the brand background, centered to a readable width. It is the `main` landmark;
 * pass `landmark={false}` inside AppFrame, which is already the `main` landmark.
 */
export function Screen({
  children,
  scroll = false,
  style,
  landmark = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  landmark?: boolean;
}) {
  const inner = (
    <View role={landmark ? 'main' : undefined} style={[styles.inner, style]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      {scroll ? <ScrollView contentContainerStyle={styles.scroll}>{inner}</ScrollView> : inner}
    </SafeAreaView>
  );
}

/** Camera mark with the EZMorph wordmark underneath. */
export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel="EZMorph">
      <Image source={logoMark} style={{ width: size * 2.25, height: size * 1.6875 }} contentFit="contain" aria-hidden accessible={false} />
      <Text style={[styles.word, { fontSize: size }]}>
        <Text style={{ color: Colors.emberHot }}>EZ</Text>Morph
      </Text>
    </View>
  );
}

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: ReactNode;
  /** Shorter, with smaller text, for a quiet second choice. Still 44 px to touch. */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
};

function ButtonFace({ label, variant = 'primary', icon, small, style, disabled, ...rest }: ButtonProps) {
  return (
    <HoverPressable
      accessibilityRole="button"
      disabled={disabled}
      hoverGlowRadius={Radius.pill}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        variant === 'primary' && emberGradient,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.45 },
        style,
      ]}
      {...rest}>
      {({ pressed }) => (
        <>
          {pressed ? <GlowOverlay radius={Radius.pill} /> : null}
          {icon}
          <Text style={[styles.buttonText, small && styles.buttonTextSmall, variant === 'primary' && { color: Colors.onEmber }]}>{label}</Text>
        </>
      )}
    </HoverPressable>
  );
}

export const Button = steady(ButtonFace);

/**
 * Small selectable pill used for presets, tabs and options. A toggle or one choice among several reports
 * its state with aria-pressed. Pass `action` for a pill that just does something (Centre, Delete), which
 * has no on/off state to report. It is 44 px tall, so it needs no extra touch area.
 */
function ChipFace({
  label,
  selected,
  onPress,
  onPressIn,
  onPressOut,
  sublabel,
  style,
  action = false,
  big = false,
  premium = false,
  locked = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  sublabel?: string;
  style?: StyleProp<ViewStyle>;
  action?: boolean;
  /** Bigger, for a button over or under the preview. */
  big?: boolean;
  /** Needs a paid plan: shows a star. `locked` adds a padlock; its press should explain, not choose it. */
  premium?: boolean;
  locked?: boolean;
}) {
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={premium ? premiumLabel(label, premium, locked) : undefined}
      hoverGlowRadius={!selected ? Radius.pill : undefined}
      {...(action ? null : pressedProps(selected))}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.chip, big && styles.chipBig, selected && styles.chipSelected, style]}>
      {({ pressed }) => (
        <>
          {pressed && !selected ? <GlowOverlay radius={Radius.pill} /> : null}
          <View style={styles.chipLine}>
            <Text style={[styles.chipText, big && Type.button, selected && styles.chipTextSelected]}>{label}</Text>
            {premium ? <PremiumMark locked={locked} /> : null}
          </View>
          {sublabel ? <Text style={[styles.chipSub, selected && styles.chipTextSelected]}>{sublabel}</Text> : null}
        </>
      )}
    </HoverPressable>
  );
}

export const Chip = steady(ChipFace);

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
    <ScrollView horizontal showsHorizontalScrollIndicator={web} contentContainerStyle={[styles.chipRow, styles.ringRoom, style]}>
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
  // The scroller clips what is outside it, and the focus ring sits 4 px outside a chip.
  ringRoom: { padding: Spacing.xs },
  wordmark: { alignItems: 'center', gap: Spacing.xs },
  word: { color: Colors.cream, fontWeight: '700', letterSpacing: -0.3 },
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  buttonSecondary: { backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonSmall: { minHeight: 44, paddingHorizontal: Spacing.md },
  buttonTextSmall: { fontSize: 16, fontWeight: '700' },
  buttonText: { color: Colors.white, fontSize: 17, fontWeight: '700' },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  chipBig: { minHeight: 52, paddingHorizontal: Spacing.xl },
  chipSelected: { ...selectionGlow, borderColor: Colors.chipOn, backgroundColor: Colors.raised },
  chipTextSelected: { color: Colors.white },
  chipText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
  chipSub: { color: Colors.muted, fontSize: 14, marginTop: 2, fontVariant: ['tabular-nums'] },
  label: { ...Type.label, color: Colors.white, textTransform: 'uppercase', marginBottom: Spacing.sm },
  note: {
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
    borderRadius: Radius.tile,
    padding: Spacing.md,
  },
  noteText: { color: Colors.muted, fontSize: 15, lineHeight: 22 },
});
