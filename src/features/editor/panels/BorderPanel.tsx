import { View } from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow } from '@/components/ui';
import { BORDER_COLORS } from '@/constants/presets';
import { BackgroundControls } from '@/features/background/BackgroundControls';
import { ColorPicker } from '@/features/color/ColorPicker';
import { useEditor } from '@/features/editor/EditorContext';
import { FRAME_STYLES } from '@/features/editor/frames';
import { THEMED_FRAMES } from '@/features/editor/themedFrames';

import { Card, styles, ZoomSlider } from './shared';

/** A themed border is pictures, which need a wider band than lines do to be made out. */
const THEMED_MIN_WIDTH = 10;

export function BorderPanel() {
  const { doc, edit } = useEditor();
  const themed = THEMED_FRAMES.some((s) => s.id === doc.frame);
  return (
    <>
      <Card title="Move and zoom">
        <ZoomSlider />
      </Card>
      <Card title="Background">
        <BackgroundControls
          value={{ ...doc, kind: doc.background }}
          swatches={BORDER_COLORS}
          onChange={({ kind, ...patch }, key) => edit({ ...patch, ...(kind ? { background: kind } : null) }, key)}
        />
      </Card>
      <Card title="Border">
        <SliderRow
          label="Border width"
          value={doc.padding}
          min={0}
          max={25}
          unit="%"
          onChange={(padding) => edit({ padding }, 'padding')}
        />
        <SliderRow label="Rounded corners" value={doc.radius} min={0} max={80} onChange={(radius) => edit({ radius }, 'radius')} />
        <View style={[styles.row, styles.gapTop]}>
          <Chip label="Shadow on" selected={doc.shadow} onPress={() => edit({ shadow: true }, 'shadow')} />
          <Chip label="Shadow off" selected={!doc.shadow} onPress={() => edit({ shadow: false }, 'shadow')} />
        </View>
      </Card>
      <Card title="Themed borders">
        <ChipRow>
          <Chip label="None" selected={doc.frame === 'none'} onPress={() => edit({ frame: 'none' }, 'frame')} />
          {THEMED_FRAMES.map((s) => (
            <Chip
              key={s.id}
              label={s.name}
              selected={doc.frame === s.id}
              onPress={() => edit({ frame: s.id, ...(doc.padding < THEMED_MIN_WIDTH ? { padding: THEMED_MIN_WIDTH } : {}) }, 'frame')}
            />
          ))}
        </ChipRow>
      </Card>
      <Card title="Border style">
        <ChipRow>
          <Chip label="None" selected={doc.frame === 'none'} onPress={() => edit({ frame: 'none' }, 'frame')} />
          {FRAME_STYLES.map((s) => (
            <Chip
              key={s.id}
              label={s.name}
              selected={doc.frame === s.id}
              // A style is drawn in the border, so give it room if there is none.
              onPress={() => edit({ frame: s.id, ...(doc.padding < 4 ? { padding: 6 } : {}) }, 'frame')}
            />
          ))}
        </ChipRow>
        {doc.frame !== 'none' && !themed && (
          <ColorPicker
            label="Style color"
            value={doc.frameColor}
            onChange={(frameColor) => edit({ frameColor }, 'frame-color')}
            swatches={BORDER_COLORS}
            style={styles.gapTop}
          />
        )}
      </Card>
    </>
  );
}
