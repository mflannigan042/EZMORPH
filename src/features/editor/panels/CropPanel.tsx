import { View } from 'react-native';

import { Chip, Label } from '@/components/ui';
import { CROPS } from '@/features/editor/doc';
import { useEditor } from '@/features/editor/EditorContext';

import { SliderRow, styles } from './shared';

export function CropPanel() {
  const { doc, edit, rotateBy } = useEditor();
  return (
    <>
      <Label>Rotate and flip</Label>
      <View style={styles.row}>
        <Chip label="↺ Left" selected={false} onPress={() => rotateBy(-90)} />
        <Chip label="↻ Right" selected={false} onPress={() => rotateBy(90)} />
        <Chip
          label="⇋ Flip"
          selected={doc.flipH}
          onPress={() => edit({ flipH: !doc.flipH }, `flip-${Date.now()}`)}
        />
        <Chip
          label="⇵ Flip"
          selected={doc.flipV}
          onPress={() => edit({ flipV: !doc.flipV }, `flip-${Date.now()}`)}
        />
      </View>
      <Label style={styles.gapTop}>Crop photo</Label>
      <View style={styles.row}>
        {CROPS.map((c) => (
          <Chip
            key={c.id}
            label={c.label}
            selected={doc.crop === c.id}
            onPress={() => edit({ crop: c.id, cropX: 0, cropY: 0 }, 'crop')}
          />
        ))}
      </View>
      {doc.crop !== 'original' && (
        <>
          <SliderRow
            label="Move left / right"
            value={doc.cropX}
            min={-100}
            max={100}
            onChange={(cropX) => edit({ cropX }, 'crop-x')}
          />
          <SliderRow
            label="Move up / down"
            value={doc.cropY}
            min={-100}
            max={100}
            onChange={(cropY) => edit({ cropY }, 'crop-y')}
          />
        </>
      )}
      <View style={[styles.row, styles.gapTop]}>
        <Chip
          label="Reset crop and rotation"
          selected={false}
          onPress={() =>
            edit(
              { rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0 },
              `reset-crop-${Date.now()}`,
            )
          }
        />
      </View>
    </>
  );
}
