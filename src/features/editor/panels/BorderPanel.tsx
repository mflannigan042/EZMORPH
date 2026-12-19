import { Pressable, View } from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow } from '@/components/ui';
import { BORDER_COLORS } from '@/constants/presets';
import { useEditor } from '@/features/editor/EditorContext';
import { FRAME_STYLES } from '@/features/editor/frames';

import { Card, styles } from './shared';

export function BorderPanel() {
  const { doc, edit } = useEditor();
  return (
    <>
      <Card title="Background">
        <View style={styles.row}>
          <Chip label="Blur" selected={doc.background === 'blur'} onPress={() => edit({ background: 'blur' }, 'bg')} />
          <Chip label="Color" selected={doc.background === 'color'} onPress={() => edit({ background: 'color' }, 'bg')} />
          <Chip
            label="Gradient"
            selected={doc.background === 'gradient'}
            onPress={() => edit({ background: 'gradient' }, 'bg')}
          />
        </View>
        <View style={[styles.row, styles.gapTop]}>
          {BORDER_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={`Border color ${c}`}
              accessibilityState={{ selected: doc.color === c && doc.background === 'color' }}
              onPress={() => edit({ color: c, background: 'color' }, 'bg')}
              style={[
                styles.swatch,
                { backgroundColor: c },
                doc.color === c && doc.background === 'color' && styles.swatchOn,
              ]}
            />
          ))}
        </View>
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
        {doc.frame !== 'none' && (
          <View style={[styles.row, styles.gapTop]}>
            {BORDER_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Style color ${c}`}
                accessibilityState={{ selected: doc.frameColor === c }}
                onPress={() => edit({ frameColor: c }, 'frame-color')}
                style={[styles.swatch, { backgroundColor: c }, doc.frameColor === c && styles.swatchOn]}
              />
            ))}
          </View>
        )}
      </Card>
    </>
  );
}
