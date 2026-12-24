import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { HoverPressable } from './HoverPressable';

import { keySplit } from './compareKey';
import { clampSplit } from './compareSplit';

import './focusRing';

const HIT = 44;
/** Below this frame width the two labels would squeeze each other, so they sit in opposite corners instead of side by side. */
const NARROW = 280;

/** On a narrow frame the size drops under the name ("Full quality · 232 KB" becomes two lines) so it isn't cut off. */
const shown = (label: string, narrow: boolean) => (narrow ? label.replace(' · ', '\n') : label);

/**
 * Two views of the same picture with a draggable divider: `left` shows on the left of it, `right` on the
 * right. Both children should fill the space they are given. The divider moves with a mouse or finger,
 * and with the arrow keys once it has focus.
 */
export function CompareSlider({
  left,
  right,
  leftLabel,
  rightLabel,
}: {
  left: ReactNode;
  right: ReactNode;
  leftLabel: string;
  rightLabel: string;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [split, setSplit] = useState(0.5);
  const drag = useRef<{ x: number; split: number } | null>(null);
  const handleRef = useRef<ComponentRef<typeof View>>(null);
  const splitNow = useRef(split);
  useEffect(() => {
    splitNow.current = split;
  }, [split]);

  useEffect(() => {
    const el = handleRef.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    const onKey = (e: KeyboardEvent) => {
      const next = keySplit(splitNow.current, e.key);
      if (next === null) return;
      e.preventDefault();
      splitNow.current = next;
      setSplit(next);
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, []);

  const x = split * box.w;
  const percent = Math.round(split * 100);
  const narrow = box.w > 0 && box.w < NARROW;

  return (
    <View
      style={styles.box}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
      }}>
      <View style={StyleSheet.absoluteFill}>{left}</View>
      <View style={[styles.clip, { left: x }]}>
        <View style={{ position: 'absolute', top: 0, left: -x, width: box.w, height: box.h }}>{right}</View>
      </View>
      <View pointerEvents="none" style={[styles.label, styles.labelTop, styles.labelLeft, narrow && styles.labelNarrow]}>
        <Text numberOfLines={narrow ? 2 : 1} style={styles.labelText}>
          {shown(leftLabel, narrow)}
        </Text>
      </View>
      <View
        pointerEvents="none"
        style={[styles.label, narrow ? styles.labelBottom : styles.labelTop, styles.labelRight, narrow && styles.labelNarrow]}>
        <Text numberOfLines={narrow ? 2 : 1} style={styles.labelText}>
          {shown(rightLabel, narrow)}
        </Text>
      </View>
      <View pointerEvents="none" style={[styles.line, { left: x - 1 }]} />
      <View
        ref={handleRef}
        accessible
        focusable
        accessibilityRole="adjustable"
        accessibilityLabel="Comparison divider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent} percent. ${leftLabel} on the left, ${rightLabel} on the right.`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => setSplit(keySplit(splitNow.current, e.nativeEvent.actionName === 'increment' ? 'ArrowRight' : 'ArrowLeft') ?? splitNow.current)}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          drag.current = { x: e.nativeEvent.pageX, split };
        }}
        onResponderMove={(e) => {
          const d = drag.current;
          if (d) setSplit(clampSplit(d.split * box.w + (e.nativeEvent.pageX - d.x), box.w));
        }}
        onResponderRelease={() => (drag.current = null)}
        onResponderTerminate={() => (drag.current = null)}
        style={[styles.handleZone, { left: x - HIT / 2 }]}>
        <View style={styles.knob}>
          <Text style={styles.knobText}>◀ ▶</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * A `CompareSlider` of two pictures drawn in the same frame, sized to `ratio` (width / height) and as large as
 * fits `box`. `busy` dims them and says Estimating…, for pictures that belong to older settings.
 */
export function CompareImages({
  box,
  ratio,
  left,
  right,
  leftLabel,
  rightLabel,
  busy = false,
}: {
  box: { w: number; h: number };
  ratio: number;
  left: string | number;
  right: string | number;
  leftLabel: string;
  rightLabel: string;
  busy?: boolean;
}) {
  const aw = Math.max(0, Math.floor(box.w - 2 * Spacing.lg));
  const ah = Math.max(0, Math.floor(box.h - 2 * Spacing.lg));
  const w = aw && ah ? Math.min(aw, ah * ratio) : 0;
  const h = w / ratio;
  const picture = (src: string | number) => (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={typeof src === 'number' ? src : { uri: src }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        cachePolicy="none"
        accessible={false}
      />
    </View>
  );
  return (
    <View style={styles.center}>
      <View style={[styles.frame, { width: w, height: h }]}>
        <CompareSlider
          left={picture(left)}
          right={picture(right)}
          leftLabel={leftLabel}
          rightLabel={rightLabel}
        />
        {busy ? (
          <View pointerEvents="none" style={styles.busy} accessibilityLiveRegion="polite">
            <Text style={styles.busyText}>Estimating…</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** A labelled on/off switch row, drawn here so its colors stay on the brand tokens. */
export function CompareSwitch({
  label,
  hint,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <HoverPressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      hoverGlowRadius={Radius.md}
      onPress={() => onChange(!value)}
      style={[styles.switchRow, disabled && { opacity: 0.45 }]}>
      <View style={styles.switchText}>
        <Text style={styles.switchLabel}>{label}</Text>
        {hint ? <Text style={styles.switchHint}>{hint}</Text> : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.thumb, value && styles.thumbOn]} />
      </View>
    </HoverPressable>
  );
}

const styles = StyleSheet.create({
  // userSelect: dragging the divider on the web must not select (and tint) the pictures under it.
  box: { flex: 1, overflow: 'hidden', userSelect: 'none' },
  clip: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: Colors.cream },
  handleZone: { position: 'absolute', top: 0, bottom: 0, width: HIT, alignItems: 'center', justifyContent: 'center' },
  knob: {
    height: HIT,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: Colors.chipOn,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knobText: { color: Colors.onChipOn, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  label: {
    position: 'absolute',
    maxWidth: '46%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.scrim,
  },
  labelTop: { top: Spacing.sm },
  labelBottom: { bottom: Spacing.sm },
  // Each label may use nearly the whole width, since the other is in the opposite corner.
  labelNarrow: { maxWidth: '90%' },
  labelLeft: { left: Spacing.sm },
  // Teal marks the "after" side only.
  labelRight: { right: Spacing.sm, borderWidth: 1, borderColor: Colors.glow },
  labelText: { color: Colors.cream, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: 4, overflow: 'hidden', backgroundColor: Colors.panel },
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.scrim,
  },
  busyText: { color: Colors.cream, fontSize: 15, fontWeight: '700' },
  switchRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  switchText: { flex: 1, gap: 2 },
  switchLabel: { color: Colors.cream, fontSize: 15, fontWeight: '700' },
  switchHint: { color: Colors.muted, fontSize: 12 },
  track: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    backgroundColor: Colors.line,
    borderWidth: 1,
    borderColor: Colors.muted,
    justifyContent: 'center',
  },
  trackOn: { backgroundColor: Colors.chipOn, borderColor: Colors.chipOn },
  thumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.muted },
  thumbOn: { backgroundColor: Colors.onChipOn, alignSelf: 'flex-end' },
});
