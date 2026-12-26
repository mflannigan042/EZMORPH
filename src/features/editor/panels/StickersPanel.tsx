import { useState } from 'react';
import { Text, View } from 'react-native';

import { HoverPressable } from '@/components/HoverPressable';
import { Radius } from '@/constants/theme';
import { SliderRow } from '@/components/SliderRow';
import { Chip, Label } from '@/components/ui';
import { useEditor } from '@/features/editor/EditorContext';
import { EMOJI, SHAPES, type Layer, newEmoji, newShape } from '@/features/editor/layers';

import { Card, ColorRow, styles, ZoomSlider } from './shared';

export function StickersPanel() {
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const { doc, selected, addLayer, updateLayer, centerLayer, deleteLayer } = useEditor();
  const { layers, slides } = doc;
  const selectedLayer = selected?.kind !== 'text' ? selected : null;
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
      <Card title="Move and zoom">
        <ZoomSlider />
      </Card>
      {selectedLayer ? (
        <Card>
          <Label>Selected sticker</Label>
          <Chip
            label={selectedLayer.layerDepth === 'back' ? 'Behind' : 'In front'}
            sublabel="Tap to switch layer position"
            selected={false}
            onPress={() => updateLayer(selectedLayer.id, { layerDepth: selectedLayer.layerDepth === 'back' ? 'front' : 'back' }, 'layer-depth')}
          />
          <SliderRow
            label="Size"
            value={selectedLayer.size}
            min={4}
            max={100}
            unit="%"
            onChange={(size) => updateLayer(selectedLayer.id, { size }, 'size')}
          />
          <SliderRow
            label="Rotation"
            value={selectedLayer.rotation}
            min={-180}
            max={180}
            unit="°"
            onChange={(rotation) => updateLayer(selectedLayer.id, { rotation }, 'rotation')}
          />
          {selectedLayer.kind === 'shape' ? (
            <ColorRow
              label="Color"
              value={selectedLayer.color}
              onChange={(color) => updateLayer(selectedLayer.id, { color }, `color-${color}`)}
              expanded={colorPickerOpen}
              onToggle={() => setColorPickerOpen((open) => !open)}
            />
          ) : null}
          <View style={[styles.row, styles.gapTop]}>
            <Chip label="Center" selected={false} action onPress={() => centerLayer(selectedLayer)} />
            <Chip label="Delete" selected={false} action onPress={() => deleteLayer(selectedLayer.id)} />
          </View>
        </Card>
      ) : (
        <Text style={[styles.hint, styles.gapTop]}>Tap a sticker to add it, then drag it on the photo.</Text>
      )}
    </>
  );
}
