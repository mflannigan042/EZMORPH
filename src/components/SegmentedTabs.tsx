import { Platform, StyleSheet, Text, View, type NativeSyntheticEvent } from 'react-native';

import { Colors, Radius } from '@/constants/theme';

import { selectionGlow } from './gradient';
import { GlowOverlay } from './GlowOverlay';
import { HoverPressable } from './HoverPressable';
import './focusRing';
import { steady } from './steady';

/**
 * Two or three tabs in one pill, with a translucent glow on the selected tab. On web the browser only
 * activates a role=tab on Enter, so Space and the left and right arrows are handled here.
 */
function SegmentedTabsFace<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  const onKeyDown = (index: number) =>
    Platform.OS === 'web'
      ? (e: NativeSyntheticEvent<{ key: string }>) => {
          const key = e.nativeEvent.key;
          const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
          if (key === ' ') {
            e.preventDefault();
            onChange(options[index].id);
          } else if (step) {
            e.preventDefault();
            const next = (index + step + options.length) % options.length;
            onChange(options[next].id);
            const sibling = (e.currentTarget as unknown as HTMLElement).parentElement?.children[next] as HTMLElement | undefined;
            sibling?.focus();
          }
        }
      : undefined;
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o, i) => {
        const selected = o.id === value;
        return (
          <HoverPressable
            key={o.id}
            accessibilityRole="tab"
            aria-selected={selected}
            hoverGlowRadius={!selected ? Radius.pill : undefined}
            onPress={() => onChange(o.id)}
            onKeyDown={onKeyDown(i)}
            style={[styles.tab, selected && styles.tabOn]}>
            {({ pressed }) => (
              <>
                {pressed && !selected ? <GlowOverlay radius={Radius.pill} /> : null}
                <Text style={[styles.text, selected && styles.textOn]}>{o.label}</Text>
              </>
            )}
          </HoverPressable>
        );
      })}
    </View>
  );
}

export const SegmentedTabs = steady(SegmentedTabsFace) as typeof SegmentedTabsFace;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    padding: 3,
  },
  tab: { flex: 1, minHeight: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tabOn: { ...selectionGlow, backgroundColor: Colors.raised },
  text: { color: Colors.muted, fontSize: 16, fontWeight: '700' },
  textOn: { color: Colors.cream },
});
