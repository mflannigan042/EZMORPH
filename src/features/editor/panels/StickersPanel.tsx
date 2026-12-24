import { useState } from 'react';
import { Text, View } from 'react-native';

import { HoverPressable } from '@/components/HoverPressable';
import { Radius } from '@/constants/theme';
import { SliderRow } from '@/components/SliderRow';
import { Chip, Label } from '@/components/ui';
import { useEditor } from '@/features/editor/EditorContext';
import { EMOJI, SHAPES, newEmoji, newShape } from '@/features/editor/layers';

import { Card, ColorRow, styles } from './shared';

export function StickersPanel() {
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const { doc, selected, addLayer, updateLayer, centerLayer, deleteLayer } = useEditor();
  const { layers, slides } = doc;
  return (
    <>
      <Card title="Shapes">
        <View style={styles.row}>
          {SHAPES.map((d) => (
            <HoverPressable
              key={d.id}
              accessibilityRole="button"
              accessibilityLabel={`Add ${d.name}`}
              hoverGlowRadius={Radius.md}
              onPress={() => addLayer(newShape(d.id, slides, layers.length))}
              style={styles.stickerBtn}>
              <Text style={styles.stickerGlyph}>{d.glyph}</Text>
            </HoverPressable>
          ))}
        </View>
      </Card>
      <Card title="Emoji">
        <View style={styles.row}>
          {EMOJI.map((e) => (
            <HoverPressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={`Add ${e} sticker`}
              hoverGlowRadius={Radius.md}
              onPress={() => addLayer(newEmoji(e, slides, layers.length))}
              style={styles.stickerBtn}>
              <Text style={styles.emojiGlyph}>{e}</Text>
            </HoverPressable>
          ))}
        </View>
      </Card>
      {selected && selected.kind !== 'text' ? (
        <Card>
          <Label>Selected sticker</Label>
          <SliderRow
            label="Size"
            value={selected.size}
            min={4}
            max={100}
            unit="%"
            onChange={(size) => updateLayer(selected.id, { size }, 'size')}
          />
          <SliderRow
            label="Rotation"
            value={selected.rotation}
            min={-180}
            max={180}
            unit="°"
            onChange={(rotation) => updateLayer(selected.id, { rotation }, 'rotation')}
          />
          {selected.kind === 'shape' ? (
            <ColorRow
              label="Color"
              value={selected.color}
              onChange={(color) => updateLayer(selected.id, { color }, `color-${color}`)}
              expanded={colorPickerOpen}
              onToggle={() => setColorPickerOpen((open) => !open)}
            />
          ) : null}
          <View style={[styles.row, styles.gapTop]}>
            <Chip label="Center" selected={false} action onPress={() => centerLayer(selected)} />
            <Chip label="Delete" selected={false} action onPress={() => deleteLayer(selected.id)} />
          </View>
        </Card>
      ) : (
        <Text style={[styles.hint, styles.gapTop]}>Tap a sticker to add it, then drag it on the photo.</Text>
      )}
    </>
  );
}
