import { Text, TextInput, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { Chip } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { newText, type TextLayer } from '@/features/editor/layers';

import { Card, TextControls, styles, ZoomSlider } from './shared';

export function TextPanel() {
  const { doc, selected, selectedId, setSelectedId, addLayer, updateLayer, centerLayer, deleteLayer } = useEditor();
  const { layers, slides } = doc;
  const selectedLayer = selected?.kind === 'text' ? (selected as TextLayer) : null;
  return (
    <Card>
      <View style={styles.row}>
        {layers
          .filter((l): l is TextLayer => l.kind === 'text')
          .map((l) => (
            <Chip
              key={l.id}
              label={l.text.trim().slice(0, 14) || 'Empty text'}
              selected={l.id === selectedId}
              onPress={() => setSelectedId(l.id)}
            />
          ))}
        <Chip label="+ Add text" selected={false} action onPress={() => addLayer(newText(slides, layers.length))} />
      </View>
      <View style={styles.gapTop}>
        <ZoomSlider />
      </View>
      {selectedLayer ? (
        <>
          <View style={{ justifyContent: 'center', marginTop: Spacing.lg }}>
            <TextInput
              accessibilityLabel="Text"
              value={selectedLayer.text}
              onChangeText={(text) => updateLayer(selectedLayer.id, { text }, 'text-typing')}
              placeholder="Type your text"
              placeholderTextColor={Colors.muted}
              maxLength={200}
              multiline
              style={[styles.input, { paddingVertical: Spacing.sm }]}
            />
            {selectedLayer.text.length > 0 && (
              <View style={{ position: 'absolute', right: 4 }}>
                <IconButton icon="close" label="Clear text" tone="ghost" onPress={() => updateLayer(selectedLayer.id, { text: '' }, 'text-typing')} />
              </View>
            )}
          </View>
          <Chip
            label={selectedLayer.layerDepth === 'back' ? 'Behind' : 'In front'}
            sublabel="Tap to switch layer position"
            selected={false}
            onPress={() => updateLayer(selectedLayer.id, { layerDepth: selectedLayer.layerDepth === 'back' ? 'front' : 'back' }, 'layer-depth')}
          />
          <TextControls
            layer={selectedLayer}
            update={(patch, key = 'text') => updateLayer(selectedLayer.id, patch, key)}
            onCenter={() => centerLayer(selectedLayer)}
            onDelete={() => deleteLayer(selectedLayer.id)}
          />
        </>
      ) : (
        <Text style={[styles.hint, styles.gapTop]}>
          Add text, or press text on the photo to edit it. Drag it on the photo to move it.
        </Text>
      )}
    </Card>
  );
}
