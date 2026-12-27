import { Text } from 'react-native';

import { BORDER_COLORS } from '@/constants/presets';
import { BackgroundControls } from '@/features/background/BackgroundControls';
import { useEditor } from '@/features/editor/EditorContext';

import { Card, styles, ZoomSlider } from './shared';

/** What shows behind the photo: its kind, shape, colors, blur and zoom. */
export function BackgroundPanel() {
  const { doc, edit } = useEditor();
  return (
    <>
      <Card title="Background">
        <BackgroundControls
          value={{ ...doc, kind: doc.background }}
          swatches={BORDER_COLORS}
          onChange={({ kind, ...patch }, key) => edit({ ...patch, ...(kind ? { background: kind } : null) }, key)}
        />
      </Card>
      <Card title="Move and zoom">
        <ZoomSlider />
        <Text style={[styles.hint, { paddingBottom: 0 }]}>To see more of the background, zoom out or add border width in Border.</Text>
      </Card>
    </>
  );
}
