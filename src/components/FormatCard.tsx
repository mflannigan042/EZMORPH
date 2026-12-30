import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { FitMode } from '@/features/editor/EditorCanvas';

import { selectionGlow } from './gradient';
import { pressedProps } from './a11y';
import { HoverPressable } from './HoverPressable';
import './focusRing';
import { steady } from './steady';

// Two tiles must fit side by side in the 340 px side panel (307 px of content, less a scrollbar), so a tile
// is a share of the row, not a fixed width. Its picture box stays inside the narrowest a tile gets (about 137 px).
const TILE_MAX_W = 160;
const FRAME_BOX = { w: 104, h: 88 };

/**
 * A size as a tile: the photo inside a mini frame in the size's own shape, then its name and
 * `W × H`. The picture is a plain image, not a Skia canvas, so a screenful of tiles stays cheap;
 * it hints at shape and fit only, not at rotation, filters or text.
 */
function FormatCardFace({
  preset,
  photoUri,
  fit,
  selected,
  onPress,
}: {
  preset: SizePreset;
  photoUri: string | number | null;
  fit: FitMode;
  selected: boolean;
  onPress: () => void;
}) {
  const k = Math.min(FRAME_BOX.w / preset.width, FRAME_BOX.h / preset.height);
  const w = Math.max(8, Math.round(preset.width * k));
  const h = Math.max(8, Math.round(preset.height * k));
  const dims = `${preset.width} × ${preset.height}`;
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={`${preset.name}, ${dims} pixels`}
      hoverGlowRadius={!selected ? Radius.tile : undefined}
      {...pressedProps(selected)}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, selected && styles.tileOn, pressed && !selected && { opacity: 0.85 }]}>
      <View style={styles.well}>
        <View style={[styles.frame, { width: w, height: h }]}>
          {photoUri !== null ? (
            <Image
              source={typeof photoUri === 'number' ? photoUri : { uri: photoUri }}
              style={StyleSheet.absoluteFill}
              contentFit={fit === 'cover' ? 'cover' : 'contain'}
              accessible={false}
            />
          ) : null}
        </View>
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {preset.short}
      </Text>
      <Text numberOfLines={1} style={styles.dims}>
        {dims}
      </Text>
    </HoverPressable>
  );
}

export const FormatCard = steady(FormatCardFace);

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: TILE_MAX_W,
    padding: Spacing.md,
    gap: 2,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  tileOn: { ...selectionGlow, backgroundColor: Colors.raised, borderColor: Colors.chipOn },
  well: { height: FRAME_BOX.h, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  frame: { backgroundColor: Colors.ink, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: Colors.line },
  name: { color: Colors.cream, fontSize: 15, fontWeight: '700' },
  dims: { color: Colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
});
