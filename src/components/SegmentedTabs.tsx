import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius } from '@/constants/theme';

/** Two or three tabs in one pill, the selected one cream with dark text. */
export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.id)}
            style={[styles.tab, selected && styles.tabOn]}>
            <Text style={[styles.text, selected && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    padding: 3,
  },
  tab: { flex: 1, minHeight: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: Colors.chipOn },
  text: { color: Colors.muted, fontSize: 14, fontWeight: '700' },
  textOn: { color: Colors.onChipOn },
});
