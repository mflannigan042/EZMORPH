import { View } from 'react-native';

import { usePremiumPrompt } from '@/components/PremiumPrompt';
import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow } from '@/components/ui';
import { BORDER_COLORS } from '@/constants/presets';
import { ColorPicker } from '@/features/color/ColorPicker';
import { ART_FRAMES } from '@/features/art/artFrames';
import { GARLAND, GARLAND_WIDTH } from '@/features/art/artIds';
import { useEditor } from '@/features/editor/EditorContext';
import { FRAME_STYLES } from '@/features/editor/frames';
import { isPremiumBorder } from '@/features/editor/premium';
import { THEMED_FRAMES } from '@/features/editor/themedFrames';

import { Card, styles } from './shared';

/** A themed border is pictures, which need a wider band than lines do to be made out. */
const THEMED_MIN_WIDTH = 10;

/** The borders that are pictures or bring their own colors, and the width each starts at if the border is thinner. */
const PICTURED = [...ART_FRAMES.map((s) => ({ id: s.id, name: s.name, start: s.start ?? THEMED_MIN_WIDTH })), ...THEMED_FRAMES.map((s) => ({ id: s.id, name: s.name, start: THEMED_MIN_WIDTH }))];

export function BorderPanel() {
  const { doc, edit, isPaid } = useEditor();
  const askForPlan = usePremiumPrompt();
  /** Star, padlock and press for a themed border. One the photo already has stays usable. */
  const themedChip = (id: string, choose: () => void) => {
    const premium = isPremiumBorder(id);
    const locked = premium && !isPaid && doc.frame !== id;
    return { premium, locked, selected: doc.frame === id, onPress: locked ? () => askForPlan('border') : choose };
  };
  const flowers = doc.frame === GARLAND.id;
  const themed = PICTURED.some((s) => s.id === doc.frame);
  // Choosing one of these made room for it, so taking it off gives that room back to the photo.
  const none = { frame: 'none', ...(flowers || themed ? { padding: 0 } : null) };
  return (
    <>
      <Card title="Border">
        <SliderRow
          label={flowers ? 'Flower size' : 'Border width'}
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
          <Chip label="None" selected={doc.frame === 'none'} onPress={() => edit(none, 'frame')} />
          <Chip
            label={GARLAND.name}
            {...themedChip(GARLAND.id, () =>
              edit({ frame: GARLAND.id, padding: doc.padding > 0 && doc.frame !== 'none' ? doc.padding : GARLAND_WIDTH }, 'frame'),
            )}
          />
          {PICTURED.map((s) => (
            <Chip
              key={s.id}
              label={s.name}
              {...themedChip(s.id, () => edit({ frame: s.id, padding: Math.max(doc.padding, s.start) }, 'frame'))}
            />
          ))}
        </ChipRow>
      </Card>
      <Card title="Border style">
        <ChipRow>
          <Chip label="None" selected={doc.frame === 'none'} onPress={() => edit(none, 'frame')} />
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
        {doc.frame !== 'none' && !themed && !flowers && (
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
