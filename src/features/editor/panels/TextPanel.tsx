import { Text, View } from 'react-native';

import { Chip } from '@/components/ui';
import { useEditor } from '@/features/editor/EditorContext';
import { newText, type TextLayer } from '@/features/editor/layers';

import { Card, TextControls, styles } from './shared';

export function TextPanel() {
  const { doc, selected, selectedId, setSelectedId, addLayer, updateLayer, centerLayer, deleteLayer } = useEditor();
  const { layers, slides } = doc;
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
      {selected?.kind === 'text' ? (
        <TextControls
          layer={selected}
          update={(patch, key = 'text') => updateLayer(selected.id, patch, key)}
          onCenter={() => centerLayer(selected)}
          onDelete={() => deleteLayer(selected.id)}
        />
      ) : (
        <Text style={[styles.hint, styles.gapTop]}>
          Add text, or press text on the photo to edit it. Drag it on the photo to move it.
        </Text>
      )}
    </Card>
  );
}
