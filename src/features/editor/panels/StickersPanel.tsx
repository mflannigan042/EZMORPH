import { Text, View } from 'react-native';

import { HoverPressable } from '@/components/HoverPressable';
import { Radius } from '@/constants/theme';
import { SliderRow } from '@/components/SliderRow';
import { Chip, Label } from '@/components/ui';
import { ColorPicker } from '@/features/color/ColorPicker';
import { useEditor } from '@/features/editor/EditorContext';
import { TEXT_COLORS } from '@/features/editor/fonts';
import { EMOJI, SHAPES, newEmoji, newShape } from '@/features/editor/layers';

import { Card, LayerMoveSliders, styles } from './shared';

export function StickersPanel() {
  const { doc, selected, setSelectedId, addLayer, updateLayer, centerLayer, deleteLayer } = useEditor();
  const { layers, slides } = doc;
  const selectedLayer = selected?.kind !== 'text' ? selected : null;
  const placed = layers.filter((l) => l.kind !== 'text');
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
      {placed.length ? (
        <Card title="On your photo">
          <View style={styles.row}>
            {placed.map((l) => (
              <Chip key={l.id} label={l.kind === 'emoji' ? l.emoji : (SHAPES.find((s) => s.id === l.shape)?.name ?? 'Sticker')} selected={l.id === selected?.id} onPress={() => setSelectedId(l.id)} />
            ))}
          </View>
        </Card>
      ) : null}
      {selectedLayer ? (
        <Card>
          <Label>Selected sticker</Label>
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
          <LayerMoveSliders layer={selectedLayer} />
          {selectedLayer.kind === 'shape' ? (
            <ColorPicker
              label="Sticker color"
              value={selectedLayer.color}
              onChange={(color) => updateLayer(selectedLayer.id, { color }, 'sticker-color')}
              alpha
              swatches={TEXT_COLORS}
              style={styles.gapTop}
            />
          ) : null}
          <View style={[styles.row, styles.gapTop]}>
            <Chip label="Center" selected={false} action onPress={() => centerLayer(selectedLayer)} />
            <Chip label="Delete" selected={false} action onPress={() => deleteLayer(selectedLayer.id)} />
          </View>
        </Card>
      ) : (
        <Text style={[styles.hint, styles.gapTop]}>Tap a sticker to add it, then drag it on the photo or move it with the sliders.</Text>
      )}
    </>
  );
}
