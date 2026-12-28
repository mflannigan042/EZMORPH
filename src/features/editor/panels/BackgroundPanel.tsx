import { Text } from 'react-native';

import { BORDER_COLORS } from '@/constants/presets';
import { BackgroundControls } from '@/features/background/BackgroundControls';
import { useEditor } from '@/features/editor/EditorContext';

import { Card, styles } from './shared';

/** What shows behind the photo: its kind, shape, colors, blur and zoom. */
export function BackgroundPanel() {
  const { doc, edit, format, setFormat } = useEditor();
  return (
    <Card title="Background">
      <BackgroundControls
        value={{ ...doc, kind: doc.background }}
        swatches={BORDER_COLORS}
        onChange={({ kind, ...patch }, key) => {
          edit({ ...patch, ...(kind ? { background: kind } : null) }, key);
          // A JPG can't be see-through, and nothing should show outside a shape.
          if (format === 'jpg' && patch.bgShape && patch.bgShape !== 'full') setFormat('png');
        }}
      />
      <Text style={[styles.hint, { paddingBottom: 0 }]}>With a shape, drag the photo to choose what shows. To see more of the background, zoom the photo out in Resize &amp; crop or add border width in Border.</Text>
    </Card>
  );
}
