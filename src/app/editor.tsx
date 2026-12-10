import Slider from '@react-native-community/slider';
import { useImage } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, Label, Wordmark } from '@/components/ui';
import { BORDER_COLORS, SIZE_PRESETS, type SizePreset } from '@/constants/presets';
import { Colors, Spacing } from '@/constants/theme';
import { EditorCanvas, type Background, type FitMode } from '@/features/editor/EditorCanvas';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, type Adjustments } from '@/features/editor/looks';

const SAMPLE = require('@/assets/images/sample.jpg');

type Tab = 'size' | 'border' | 'filter' | 'ai';

export default function Editor() {
  const router = useRouter();
  const [source, setSource] = useState<string | number>(SAMPLE);
  const image = useImage(source);

  const [preset, setPreset] = useState<SizePreset>(SIZE_PRESETS[0]);
  const [tab, setTab] = useState<Tab>('size');
  const [fit, setFit] = useState<FitMode>('contain');
  const [zoom, setZoom] = useState(1);
  const [background, setBackground] = useState<Background>('blur');
  const [color, setColor] = useState<string>(BORDER_COLORS[0]);
  const [padding, setPadding] = useState(6);
  const [radius, setRadius] = useState(0);
  const [shadow, setShadow] = useState(true);
  const [look, setLook] = useState('original');
  const [adj, setAdj] = useState<Adjustments>(NO_ADJUSTMENTS);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const matrix = useMemo(() => buildMatrix(look, adj), [look, adj]);

  // Fit the chosen output shape inside the space available for the preview.
  const ratio = preset.width / preset.height;
  const pw = box.w && box.h ? Math.min(box.w, box.h * ratio) : 0;
  const ph = pw / ratio;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: Math.floor(width - 32), h: Math.floor(height - 32) });
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled && result.assets?.[0]) setSource(result.assets[0].uri);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.top}>
        <Wordmark size={20} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>Settings</Text>
        </Pressable>
      </View>

      <View style={styles.meta}>
        <Text style={styles.metaName}>{preset.name}</Text>
        <Text style={styles.metaDims}>
          {preset.width} × {preset.height}
        </Text>
      </View>

      <View style={styles.stage} onLayout={onLayout}>
        <View style={[styles.frame, { width: pw, height: ph }]}>
          <EditorCanvas
            image={image}
            width={pw}
            height={ph}
            state={{ fit, zoom, background, color, padding, radius, shadow, matrix }}
          />
        </View>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {(['size', 'border', 'filter', 'ai'] as Tab[]).map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            onPress={() => setTab(t)}
            style={[styles.tab, tab === t && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t && { color: Colors.cream }]}>
              {t === 'ai' ? 'AI' : t[0].toUpperCase() + t.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelInner}>
        {tab === 'size' && (
          <>
            <Label>Fit to</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {SIZE_PRESETS.map((p) => (
                <Chip
                  key={p.id}
                  label={p.short}
                  sublabel={`${p.width}×${p.height}`}
                  selected={p.id === preset.id}
                  onPress={() => setPreset(p)}
                />
              ))}
            </ScrollView>
            <Label style={styles.gapTop}>Photo fit</Label>
            <View style={styles.row}>
              <Chip label="No crop" selected={fit === 'contain'} onPress={() => setFit('contain')} />
              <Chip label="Fill frame" selected={fit === 'cover'} onPress={() => setFit('cover')} />
            </View>
            <SliderRow label="Zoom" value={zoom * 100} min={50} max={200} unit="%" onChange={(v) => setZoom(v / 100)} />
          </>
        )}

        {tab === 'border' && (
          <>
            <Label>Background</Label>
            <View style={styles.row}>
              <Chip label="Blur" selected={background === 'blur'} onPress={() => setBackground('blur')} />
              <Chip label="Color" selected={background === 'color'} onPress={() => setBackground('color')} />
              <Chip label="Gradient" selected={background === 'gradient'} onPress={() => setBackground('gradient')} />
            </View>
            <Label style={styles.gapTop}>Color</Label>
            <View style={styles.row}>
              {BORDER_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Border color ${c}`}
                  accessibilityState={{ selected: color === c && background === 'color' }}
                  onPress={() => {
                    setColor(c);
                    setBackground('color');
                  }}
                  style={[styles.swatch, { backgroundColor: c }, color === c && background === 'color' && styles.swatchOn]}
                />
              ))}
            </View>
            <SliderRow label="Border width" value={padding} min={0} max={25} unit="%" onChange={setPadding} />
            <SliderRow label="Rounded corners" value={radius} min={0} max={80} onChange={setRadius} />
            <View style={styles.row}>
              <Chip label="Shadow on" selected={shadow} onPress={() => setShadow(true)} />
              <Chip label="Shadow off" selected={!shadow} onPress={() => setShadow(false)} />
            </View>
          </>
        )}

        {tab === 'filter' && (
          <>
            <Label>Looks</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {LOOKS.map((l) => (
                <Chip key={l.id} label={l.name} selected={look === l.id} onPress={() => setLook(l.id)} />
              ))}
            </ScrollView>
            <SliderRow label="Brightness" value={adj.brightness} min={-100} max={100} onChange={(v) => setAdj({ ...adj, brightness: v })} />
            <SliderRow label="Contrast" value={adj.contrast} min={-100} max={100} onChange={(v) => setAdj({ ...adj, contrast: v })} />
            <SliderRow label="Saturation" value={adj.saturation} min={-100} max={100} onChange={(v) => setAdj({ ...adj, saturation: v })} />
            <SliderRow label="Warmth" value={adj.warmth} min={-100} max={100} onChange={(v) => setAdj({ ...adj, warmth: v })} />
          </>
        )}

        {tab === 'ai' && (
          <>
            <Label>AI tools</Label>
            <Text style={styles.aiText}>
              AI Expand, background swap, object removal and cutouts arrive in the AI step of the build. Each paid plan
              will include 60 AI edits a month (30 on Lifetime).
            </Text>
          </>
        )}
      </ScrollView>

      <View style={styles.actions}>
        <Button label="Choose photo" variant="secondary" onPress={pickPhoto} style={{ flex: 1 }} />
        <Button label="Export" disabled style={{ flex: 1 }} accessibilityHint="Export arrives in the next build step" />
      </View>
    </SafeAreaView>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const shown = Math.round(value);
  return (
    <View style={styles.gapTop}>
      <View style={styles.sliderHead}>
        <Label style={{ marginBottom: 0 }}>{label}</Label>
        <Text style={styles.sliderValue}>
          {shown > 0 && min < 0 ? '+' : ''}
          {shown}
          {unit}
        </Text>
      </View>
      <Slider
        accessibilityLabel={label}
        minimumValue={min}
        maximumValue={max}
        step={1}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={Colors.emberHot}
        maximumTrackTintColor={Colors.line}
        thumbTintColor={Colors.cream}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  iconBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.sm },
  iconBtnText: { color: Colors.muted, fontWeight: '700' },
  meta: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, paddingBottom: Spacing.xs },
  metaName: { color: Colors.cream, fontWeight: '700', fontSize: 13 },
  metaDims: { color: Colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 240 },
  frame: { borderRadius: 4, overflow: 'hidden', backgroundColor: Colors.panel },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: Colors.line },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  tabOn: { borderColor: Colors.ember },
  tabText: { color: Colors.muted, fontWeight: '700', fontSize: 14 },
  panel: { maxHeight: 250, backgroundColor: Colors.panel },
  panelInner: { padding: Spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: Colors.line },
  swatchOn: { borderColor: Colors.emberHot, transform: [{ scale: 1.08 }] },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sliderValue: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
  aiText: { color: Colors.muted, lineHeight: 21 },
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.ink,
  },
});

