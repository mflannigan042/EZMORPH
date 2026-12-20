import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, ChipRow, Label } from '@/components/ui';
import {
  ALL_SIZES,
  SIZE_CATEGORIES,
  categoryOf,
  ratioLabel,
  searchSizes,
  sizesIn,
  type SizeGroup,
  type SizePreset,
} from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  /** The preset in use. A saved project opens on the destination it belongs to. */
  selectedId: string;
  onSelect: (preset: SizePreset) => void;
  /** An extra chip after the sizes, for the editor's Custom size. */
  custom?: { selected: boolean; sublabel: string; onPress: () => void };
};

/**
 * Pick a destination and its size. Type to search every size ("story", "steam", "1080x1350", "9:16"),
 * or open a category, then a destination, then one of its sizes. Used by the editor, Batch and Collage.
 */
export function SizePicker({ selectedId, onSelect, custom }: Props) {
  const selected = ALL_SIZES.find((p) => p.id === selectedId) ?? null;
  const [group, setGroup] = useState<SizeGroup>(() => (selected && !selected.popular ? selected.group : 'Popular'));
  const [query, setQuery] = useState('');
  const category = categoryOf(group) ?? SIZE_CATEGORIES[0];
  const found = query.trim() ? searchSizes(query) : null;

  return (
    <View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search: story, steam, 1080x1350, 9:16"
        placeholderTextColor={Colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Search sizes by platform, name, pixels or ratio"
        style={styles.input}
      />
      {found ? (
        <>
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {found.length === 0 ? 'No size matches that. Try a platform name, or pixels such as 1080x1350.' : `${found.length} found`}
          </Text>
          <ChipRow>
            {found.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                sublabel={`${p.width}×${p.height} · ${ratioLabel(p.width, p.height)}`}
                selected={p.id === selectedId}
                onPress={() => onSelect(p)}
              />
            ))}
          </ChipRow>
        </>
      ) : (
        <>
          <Label style={styles.gap}>Category</Label>
          <ChipRow>
            {SIZE_CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} selected={c.id === category.id} onPress={() => setGroup(c.groups[0])} />
            ))}
          </ChipRow>
          {category.groups.length > 1 ? (
            <>
              <Label style={styles.gap}>Platform</Label>
              <ChipRow>
                {category.groups.map((g) => (
                  <Chip key={g} label={g} selected={g === group} onPress={() => setGroup(g)} />
                ))}
              </ChipRow>
            </>
          ) : null}
          <Label style={styles.gap}>Size</Label>
          <ChipRow>
            {sizesIn(group).map((p) => (
              <Chip
                key={p.id}
                label={p.short}
                sublabel={`${p.width}×${p.height}`}
                selected={p.id === selectedId}
                onPress={() => onSelect(p)}
              />
            ))}
            {custom ? <Chip label="Custom" sublabel={custom.sublabel} selected={custom.selected} onPress={custom.onPress} /> : null}
          </ChipRow>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
  },
  hint: { color: Colors.muted, fontSize: 12, marginVertical: Spacing.sm },
  gap: { marginTop: Spacing.md },
});
