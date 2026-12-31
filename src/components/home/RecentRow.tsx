import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import '@/components/focusRing';
import { HoverPressable } from '@/components/HoverPressable';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { projectTitle } from '@/features/projects/name';
import type { ExportedProject } from '@/features/projects/recents';

function when(ms: number): string {
  return new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Photos exported lately, newest first. Tapping one reopens it for another edit. */
export function RecentRow({ items, onOpen }: { items: ExportedProject[]; onOpen: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((p) => (
        <HoverPressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`Edit again, ${projectTitle(p)}, exported ${when(p.exportedAt)}`}
          hoverGlowRadius={Radius.tile}
          onPress={() => onOpen(p.id)}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
          <View style={styles.thumbBox}>
            {p.thumb ? (
              <Image source={{ uri: p.thumb }} style={styles.thumb} resizeMode="contain" />
            ) : (
              <Text style={styles.none}>No preview</Text>
            )}
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {projectTitle(p)}
          </Text>
          <Text style={styles.date}>{when(p.exportedAt)}</Text>
          <Text style={styles.again}>Edit again</Text>
        </HoverPressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // 4 px of room so the focus ring on a card isn't clipped by the scroller.
  row: { gap: Spacing.md, padding: Spacing.xs },
  card: {
    width: 150,
    gap: Spacing.xs,
    padding: Spacing.sm,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  thumbBox: {
    height: 110,
    borderRadius: Radius.md,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: '100%' },
  none: { ...Type.small, color: Colors.muted },
  name: { ...Type.small, fontSize: 16, color: Colors.cream },
  date: { ...Type.small, fontWeight: '400', color: Colors.muted },
  again: { ...Type.small, fontWeight: '700', color: Colors.emberHot },
});
