import { View } from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow } from '@/components/ui';
import { useEditor } from '@/features/editor/EditorContext';
import { LOOKS, NO_ADJUSTMENTS } from '@/features/editor/looks';

import { Card, styles, ZoomSlider } from './shared';

export function FilterPanel() {
  const { doc, edit, setAdj, setHoverLookId } = useEditor();
  const adj = doc.adj;
  return (
    <>
      <Card title="Looks">
        <ZoomSlider />
        <ChipRow style={styles.gapTop}>
          {LOOKS.map((l) => (
            <Chip
              key={l.id}
              label={l.name}
              selected={doc.look === l.id}
              onPress={() => edit({ look: l.id }, 'look')}
              onPressIn={() => setHoverLookId(l.id)}
              onPressOut={() => setHoverLookId(null)}
            />
          ))}
        </ChipRow>
      </Card>
      <Card title="Adjust">
        <SliderRow label="Brightness" value={adj.brightness} min={-100} max={100} onChange={(v) => setAdj({ brightness: v }, 'adj-brightness')} />
        <SliderRow label="Contrast" value={adj.contrast} min={-100} max={100} onChange={(v) => setAdj({ contrast: v }, 'adj-contrast')} />
        <SliderRow label="Saturation" value={adj.saturation} min={-100} max={100} onChange={(v) => setAdj({ saturation: v }, 'adj-saturation')} />
        <SliderRow label="Warmth" value={adj.warmth} min={-100} max={100} onChange={(v) => setAdj({ warmth: v }, 'adj-warmth')} />
        <SliderRow label="Tint" value={adj.tint} min={-100} max={100} onChange={(v) => setAdj({ tint: v }, 'adj-tint')} />
        <SliderRow label="Fade" value={adj.fade} min={0} max={100} onChange={(v) => setAdj({ fade: v }, 'adj-fade')} />
        <SliderRow label="Vignette" value={adj.vignette} min={0} max={100} onChange={(v) => setAdj({ vignette: v }, 'adj-vignette')} />
        <SliderRow label="Sharpen" value={adj.sharpen} min={0} max={100} onChange={(v) => setAdj({ sharpen: v }, 'adj-sharpen')} />
        <View style={[styles.row, styles.gapTop]}>
          <Chip label="Reset adjustments" selected={false} action onPress={() => edit({ adj: NO_ADJUSTMENTS }, 'adj-reset')} />
        </View>
      </Card>
    </>
  );
}
