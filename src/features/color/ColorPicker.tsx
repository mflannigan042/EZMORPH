import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { pressedProps } from '@/components/a11y';
import { colorName, isLightColor } from '@/components/colorName';
import { HoverPressable } from '@/components/HoverPressable';
import { Icon } from '@/components/Icon';
import { Label } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { clamp, hslToHsva, hsvaToHsl, hsvaToRgba, parseColor, parseHex, rgbaToHex, rgbaToHsva, type Hsva, type Rgba } from './colorMath';
import { steady } from '@/components/steady';

/**
 * The app's one colour control: a button showing the colour, which opens a panel with a
 * saturation and brightness square, hue and opacity rails, HEX / RGB / HSL fields, the screen
 * eyedropper where the browser has one, and preset swatches. HSV is kept inside, so dragging
 * through black or white doesn't lose the hue.
 */
type ColorPickerProps = {
  /** What the colour is for, such as "Text color". Shown above the button and read out. */
  label: string;
  value: string;
  onChange: (hex: string) => void;
  /** Adds the opacity rail and writes 8-digit hex below full opacity. */
  alpha?: boolean;
  swatches?: readonly string[];
  style?: StyleProp<ViewStyle>;
};

const PANEL_W = 268;
const INNER_W = PANEL_W - Spacing.md * 2 - 2;
const SQUARE_H = 164;
const EDGE = 12;
const FORMATS = ['hex', 'rgb', 'hsl'] as const;
const pureHue = (h: number) => rgbaToHex(hsvaToRgba({ h, s: 100, v: 100, a: 1 }));
const HUES = [0, 60, 120, 180, 240, 300, 360].map(pureHue);
const WEB = Platform.OS === 'web';

type Anchor = { x: number; y: number; w: number; h: number };
type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
const eyeDropper = () => (WEB ? (globalThis as { EyeDropper?: EyeDropperCtor }).EyeDropper : undefined);

function ColorPickerFace({ label, value, onChange, alpha = false, swatches, style }: ColorPickerProps) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const shown = rgbaToHex(parseColor(value), alpha);
  const open = () => button.current?.measureInWindow((x, y, w, h) => setAnchor({ x, y, w, h }));
  return (
    <View style={style}>
      <Label>{label}</Label>
      <View ref={button} collapsable={false} style={styles.triggerBox}>
        <HoverPressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${colorName(shown)}. Change`}
          hoverGlowRadius={Radius.md}
          onPress={open}
          style={styles.trigger}>
          <Checkered w={24} h={24} radius={6} color={shown} />
          <Text style={styles.triggerText}>{shown}</Text>
        </HoverPressable>
      </View>
      {anchor ? (
        <Popover anchor={anchor} label={label} onClose={() => setAnchor(null)}>
          {(setDragging) => (
            <Panel value={value} onChange={onChange} alpha={alpha} swatches={swatches} label={label} setDragging={setDragging} onClose={() => setAnchor(null)} />
          )}
        </Popover>
      ) : null}
    </View>
  );
}

export const ColorPicker = steady(ColorPickerFace);

/** Below the button, or above it when there is no room, and always inside the window. */
function Popover({
  anchor,
  label,
  onClose,
  children,
}: {
  anchor: Anchor;
  label: string;
  onClose: () => void;
  children: (setDragging: (on: boolean) => void) => ReactNode;
}) {
  const win = useWindowDimensions();
  const reduced = useReducedMotion();
  const [height, setHeight] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!height) return;
    Animated.timing(shown, { toValue: 1, duration: reduced ? 0 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: !WEB }).start();
  }, [height, reduced, shown]);

  const tall = Math.min(height, win.height - EDGE * 2);
  const below = anchor.y + anchor.h + Spacing.sm;
  const above = anchor.y - Spacing.sm - tall;
  const top = below + tall <= win.height - EDGE ? below : above >= EDGE ? above : Math.max(EDGE, win.height - EDGE - tall);
  const left = clamp(anchor.x, EDGE, Math.max(EDGE, win.width - PANEL_W - EDGE));
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close color picker" style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View
        role="dialog"
        aria-label={label}
        style={[
          styles.panel,
          { left, top, maxHeight: win.height - EDGE * 2, opacity: shown, transform: [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
        ]}>
        <ScrollView scrollEnabled={!dragging} onContentSizeChange={(_, h) => setHeight(h + 2)}>
          {children(setDragging)}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

function Panel({
  value,
  onChange,
  alpha,
  swatches,
  label,
  setDragging,
  onClose,
}: {
  value: string;
  onChange: (hex: string) => void;
  alpha: boolean;
  swatches?: readonly string[];
  label: string;
  setDragging: (on: boolean) => void;
  onClose: () => void;
}) {
  const [hsva, setHsva] = useState<Hsva>(() => rgbaToHsva(parseColor(value)));
  const [format, setFormat] = useState<(typeof FORMATS)[number]>('hex');
  const rgba = hsvaToRgba(hsva);
  const hex = rgbaToHex(rgba, alpha);
  const solid = rgbaToHex(rgba);
  const hsl = hsvaToHsl(hsva);

  // Adopt a colour changed from outside (undo) only when it differs from the one shown, so hue survives.
  const external = rgbaToHex(parseColor(value), alpha);
  const [seen, setSeen] = useState(external);
  if (external !== seen) {
    setSeen(external);
    if (external !== hex) {
      const next = rgbaToHsva(parseColor(value));
      setHsva({ ...next, h: next.s === 0 || next.v === 0 ? hsva.h : next.h });
    }
  }

  const commit = (next: Hsva) => {
    setHsva(next);
    onChange(rgbaToHex(hsvaToRgba(next), alpha));
  };
  const patch = (p: Partial<Hsva>) => commit({ ...hsva, ...p });
  const fromRgba = (next: Rgba) => {
    const c = rgbaToHsva(next);
    commit({ ...c, h: c.s === 0 || c.v === 0 ? hsva.h : c.h });
  };
  const pickFromScreen = async () => {
    const Ctor = eyeDropper();
    if (!Ctor) return;
    try {
      const parsed = parseHex((await new Ctor().open()).sRGBHex);
      if (parsed) fromRgba({ ...parsed, a: hsva.a });
    } catch {
      // Dismissed with Escape: nothing to report.
    }
  };

  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          {label}
        </Text>
        <SmallButton label="Close color picker" onPress={onClose}>
          <Icon name="close" size={20} />
        </SmallButton>
      </View>

      <Drag
        label="Saturation and brightness"
        valueText={`Saturation ${Math.round(hsva.s)}%, brightness ${Math.round(hsva.v)}%`}
        now={hsva.v}
        max={100}
        setDragging={setDragging}
        onPoint={(x, y) => patch({ s: (x / INNER_W) * 100, v: (1 - y / SQUARE_H) * 100 })}
        onStep={(dx, dy) => patch({ s: clamp(hsva.s + dx), v: clamp(hsva.v + dy) })}
        onEnds={(end) => patch({ s: end ? 100 : 0, v: 100 })}
        style={styles.square}>
        <Canvas style={{ width: INNER_W, height: SQUARE_H }}>
          <Rect x={0} y={0} width={INNER_W} height={SQUARE_H} color={pureHue(hsva.h)} />
          <Rect x={0} y={0} width={INNER_W} height={SQUARE_H}>
            <LinearGradient start={vec(0, 0)} end={vec(INNER_W, 0)} colors={['#FFFFFFFF', '#FFFFFF00']} />
          </Rect>
          <Rect x={0} y={0} width={INNER_W} height={SQUARE_H}>
            <LinearGradient start={vec(0, SQUARE_H)} end={vec(0, 0)} colors={['#000000FF', '#00000000']} />
          </Rect>
        </Canvas>
        <View
          style={[styles.thumb, { left: clamp((hsva.s / 100) * INNER_W - 8, 0, INNER_W - 16), top: clamp((1 - hsva.v / 100) * SQUARE_H - 8, 0, SQUARE_H - 16), backgroundColor: solid }]}
        />
      </Drag>

      <View style={styles.row}>
        <Checkered w={32} h={32} radius={16} color={hex} />
        {eyeDropper() ? (
          <SmallButton label="Pick a color from the screen" onPress={pickFromScreen}>
            <Icon name="eyedropper" size={20} />
          </SmallButton>
        ) : null}
        <Text style={styles.value}>{hex}</Text>
      </View>

      <Rail label="Hue" at={hsva.h / 360} now={hsva.h} max={360} text={`${Math.round(hsva.h)} degrees`} thumb={pureHue(hsva.h)} colors={HUES} setDragging={setDragging} onChange={(n) => patch({ h: n })} />
      {alpha ? (
        <Rail label="Opacity" at={hsva.a} now={hsva.a * 100} max={100} text={`${Math.round(hsva.a * 100)}%`} thumb={solid} colors={[`${solid}00`, solid]} checker setDragging={setDragging} onChange={(n) => patch({ a: n / 100 })} />
      ) : null}

      <View style={styles.fields}>
        {format === 'hex' ? (
          <Field label="HEX" text={hex.slice(1)} onCommit={(t) => {
            const parsed = parseHex(t);
            if (parsed) fromRgba(alpha && parsed.a < 1 ? parsed : { ...parsed, a: hsva.a });
          }} />
        ) : null}
        {format === 'rgb'
          ? (['r', 'g', 'b'] as const).map((k) => (
              <NumberField key={k} label={k.toUpperCase()} value={rgba[k]} max={255} onCommit={(n) => fromRgba({ ...rgba, [k]: n })} />
            ))
          : null}
        {format === 'hsl'
          ? (['h', 's', 'l'] as const).map((k) => (
              <NumberField key={k} label={k.toUpperCase()} value={hsl[k]} max={k === 'h' ? 360 : 100} onCommit={(n) => commit(hslToHsva({ ...hsl, [k]: n }, hsva.a))} />
            ))
          : null}
        {alpha && format !== 'hex' ? <NumberField label="A" value={hsva.a * 100} max={100} onCommit={(n) => patch({ a: n / 100 })} /> : null}
        <SmallButton
          label={`Color format: ${format.toUpperCase()}. Switch format`}
          onPress={() => setFormat(FORMATS[(FORMATS.indexOf(format) + 1) % FORMATS.length])}>
          <Icon name="selector" size={20} />
        </SmallButton>
      </View>

      {swatches?.length ? (
        <View style={styles.swatches}>
          {swatches.map((c) => {
            const on = c.toUpperCase() === solid;
            return (
              <HoverPressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={colorName(c)}
                {...pressedProps(on)}
                onPress={() => {
                  const parsed = parseHex(c);
                  if (parsed) fromRgba({ ...parsed, a: hsva.a });
                }}
                style={styles.swatchHit}>
                <View style={[styles.swatch, { backgroundColor: c }]}>
                  {on ? <Icon name="check" size={18} color={isLightColor(c) ? Colors.ink : '#FFFFFF'} /> : null}
                </View>
              </HoverPressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/** A surface that is dragged with a finger or pointer, or stepped with the arrow keys (Shift for bigger steps). */
function Drag({
  label,
  valueText,
  now,
  max,
  setDragging,
  onPoint,
  onStep,
  onEnds,
  style,
  children,
}: {
  label: string;
  valueText: string;
  now: number;
  max: number;
  setDragging: (on: boolean) => void;
  onPoint: (x: number, y: number) => void;
  onStep: (dx: number, dy: number) => void;
  onEnds: (end: boolean) => void;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const point = (e: GestureResponderEvent) => onPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
  const key = (e: { key: string; shiftKey: boolean; preventDefault: () => void }) => {
    const n = e.shiftKey ? 10 : 1;
    const steps: Record<string, [number, number]> = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, n], ArrowDown: [0, -n], PageUp: [10, 10], PageDown: [-10, -10] };
    if (e.key === 'Home' || e.key === 'End') onEnds(e.key === 'End');
    else if (steps[e.key]) onStep(...steps[e.key]);
    else return;
    e.preventDefault();
  };
  return (
    <View
      accessible
      focusable
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: Math.round(now), text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 5 : -5, 0)}
      {...(WEB ? ({ onKeyDown: key } as object) : null)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        setDragging(true);
        point(e);
      }}
      onResponderMove={point}
      onResponderRelease={() => setDragging(false)}
      onResponderTerminate={() => setDragging(false)}
      style={style}>
      {/* The children ignore touches, so positions are always measured from this surface. */}
      <View style={styles.through}>{children}</View>
    </View>
  );
}

function Rail({
  label,
  at,
  now,
  max,
  text,
  thumb,
  colors,
  checker = false,
  setDragging,
  onChange,
}: {
  label: string;
  /** Thumb position, 0 to 1. */
  at: number;
  now: number;
  max: number;
  text: string;
  thumb: string;
  colors: string[];
  checker?: boolean;
  setDragging: (on: boolean) => void;
  onChange: (next: number) => void;
}) {
  return (
    <Drag
      label={label}
      valueText={text}
      now={now}
      max={max}
      setDragging={setDragging}
      onPoint={(x) => onChange(clamp((x - 9) / (INNER_W - 18), 0, 1) * max)}
      onStep={(dx, dy) => onChange(clamp(now + (dx || dy), 0, max))}
      onEnds={(end) => onChange(end ? max : 0)}
      style={styles.rail}>
      <View style={styles.track}>
        {checker ? <Checks w={INNER_W} h={12} /> : null}
        <Canvas style={StyleSheet.absoluteFill}>
          <Rect x={0} y={0} width={INNER_W} height={12}>
            <LinearGradient start={vec(0, 0)} end={vec(INNER_W, 0)} colors={colors} />
          </Rect>
        </Canvas>
      </View>
      <View style={[styles.thumb, styles.railThumb, { left: at * (INNER_W - 18), backgroundColor: thumb }]} />
    </Drag>
  );
}

/** The squares that show through a see-through colour. */
function Checks({ w, h }: { w: number; h: number }) {
  const size = 6;
  return (
    <View style={[StyleSheet.absoluteFill, styles.checks]}>
      {Array.from({ length: Math.ceil(h / size) }, (_, y) => (
        <View key={y} style={{ flexDirection: 'row' }}>
          {Array.from({ length: Math.ceil(w / size) }, (_, x) => (
            <View key={x} style={{ width: size, height: size, backgroundColor: (x + y) % 2 ? Colors.control : 'transparent' }} />
          ))}
        </View>
      ))}
    </View>
  );
}

function Checkered({ w, h, radius, color }: { w: number; h: number; radius: number; color: string }) {
  return (
    <View style={[styles.checkered, { width: w, height: h, borderRadius: radius }]}>
      <Checks w={w} h={h} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />
    </View>
  );
}

function SmallButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <HoverPressable accessibilityRole="button" accessibilityLabel={label} hoverGlowRadius={Radius.md} onPress={onPress} style={styles.smallButton}>
      {children}
    </HoverPressable>
  );
}

/** A field that keeps what is typed until Enter or leaving it, then shows the real value again. */
function Field({ label, text, onCommit, onStep }: { label: string; text: string; onCommit: (t: string) => void; onStep?: (by: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null) onCommit(draft);
    setDraft(null);
  };
  return (
    <View style={styles.field}>
      <TextInput
        accessibilityLabel={label === 'HEX' ? 'Hex color' : label}
        value={draft ?? text}
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        onKeyPress={(e) => {
          const key = e.nativeEvent.key;
          if (!onStep || (key !== 'ArrowUp' && key !== 'ArrowDown')) return;
          e.preventDefault();
          setDraft(null);
          onStep(key === 'ArrowUp' ? 1 : -1);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        style={styles.input}
      />
      <Text style={styles.fieldLabel}>{label}</Text>
    </View>
  );
}

function NumberField({ label, value, max, onCommit }: { label: string; value: number; max: number; onCommit: (n: number) => void }) {
  return (
    <Field
      label={label}
      text={String(Math.round(value))}
      onCommit={(t) => {
        const n = Number.parseFloat(t);
        if (!Number.isNaN(n)) onCommit(clamp(Math.round(n), 0, max));
      }}
      onStep={(by) => onCommit(clamp(Math.round(value) + by, 0, max))}
    />
  );
}

const styles = StyleSheet.create({
  triggerBox: { alignSelf: 'flex-start' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 44,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.ink,
  },
  triggerText: { ...Type.small, color: Colors.cream, fontVariant: ['tabular-nums'] },
  panel: {
    position: 'absolute',
    width: PANEL_W,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.panel,
    overflow: 'hidden',
    boxShadow: '0px 18px 48px rgba(0,0,0,0.5)',
  },
  body: { padding: Spacing.md, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...Type.small, color: Colors.cream, fontWeight: '700' },
  square: { width: INNER_W, height: SQUARE_H, borderRadius: Radius.md, overflow: 'hidden' },
  through: { flex: 1, justifyContent: 'center', pointerEvents: 'none' },
  thumb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#FFFFFF', boxShadow: '0px 1px 4px rgba(0,0,0,0.5)' },
  rail: { width: INNER_W, height: 44, marginVertical: -Spacing.sm },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  railThumb: { top: 13, width: 18, height: 18, borderRadius: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  value: { ...Type.small, color: Colors.muted, flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  checks: { overflow: 'hidden', backgroundColor: Colors.raised },
  checkered: { overflow: 'hidden', borderWidth: 1, borderColor: Colors.edge },
  smallButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md },
  fields: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xs },
  field: { flex: 1, minWidth: 0, alignItems: 'center', gap: Spacing.xs },
  input: {
    width: '100%',
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.control,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    textAlign: 'center',
    fontSize: 15,
    paddingHorizontal: 0,
  },
  fieldLabel: { ...Type.label, fontSize: 14, color: Colors.white },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: Colors.line, paddingTop: Spacing.sm },
  swatchHit: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: Colors.muted, alignItems: 'center', justifyContent: 'center' },
});
