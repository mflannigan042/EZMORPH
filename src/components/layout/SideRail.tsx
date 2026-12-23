import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { videoToolAvailable } from '@/features/video/resizeVideo';

import { selectionGlow } from '../gradient';
import { currentProps } from '../a11y';
import { Icon, type IconName } from '../Icon';
import { GlowOverlay } from '../GlowOverlay';
import { HoverPressable } from '../HoverPressable';
import { Wordmark } from '../ui';
import '../focusRing';
import { railWidthFor } from './layoutMode';
import { TOOLS, railAction, routeFor, type NavId } from './nav';

type Item = { id: NavId; label: string; icon: IconName };

const TOP: Item[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'projects', label: 'My images', icon: 'images' },
];
const CREATE: Item[] = [
  { id: 'batch', label: 'Batch', icon: 'batch' },
  { id: 'collage', label: 'Collage', icon: 'collage' },
  // Hidden where this device can't resize video, as in the rest of the app.
  ...(videoToolAvailable ? [{ id: 'video' as const, label: 'Video', icon: 'video' as const }] : []),
];
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: 'TOOLS', items: TOOLS.filter((t) => t.group === 'tools') },
  { title: 'STYLE', items: TOOLS.filter((t) => t.group === 'style') },
  { title: 'CREATE', items: CREATE },
];

export function SideRail({ active, project }: { active: NavId; project?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = useGlobalSearchParams<{ project?: string }>().project;
  const { width } = useWindowDimensions();
  const railWidth = railWidthFor(width);
  const wide = railWidth === 232;

  const item = ({ id, label, icon }: Item) => {
    const on = id === active;
    return (
      <HoverPressable
        key={id}
        accessibilityRole="button"
        accessibilityLabel={label}
        hoverGlowRadius={!on ? Radius.md : undefined}
        {...currentProps(on)}
        onPress={() => {
          const action = railAction(pathname, current, id, project);
          if (action === 'setParams') router.setParams({ tool: id });
          else if (action === 'start') router.navigate({ pathname: '/home', params: { start: id } } as never, { dangerouslySingular: true });
          else if (action === 'navigate') router.navigate(routeFor(id, project) as never, { dangerouslySingular: true });
          else router.push(routeFor(id, project) as never);
        }}
        style={[styles.item, !wide && styles.itemNarrow, on && styles.itemOn]}>
        {({ pressed }) => (
          <>
            {pressed && !on ? <GlowOverlay radius={Radius.md} /> : null}
            <Icon name={icon} size={22} color={on ? Colors.cream : Colors.muted} />
            {wide ? <Text style={[styles.label, { color: on ? Colors.cream : Colors.muted }]}>{label}</Text> : null}
          </>
        )}
      </HoverPressable>
    );
  };

  return (
    <View role="navigation" aria-label="Main" style={[styles.rail, { width: railWidth }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {railWidth > 100 ? (
          <View style={styles.brand}>
            <Wordmark size={16} />
          </View>
        ) : null}
        {TOP.map(item)}
        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.section}>
            {wide ? <Text style={styles.heading}>{s.title}</Text> : <View style={styles.divider} />}
            {s.items.map(item)}
          </View>
        ))}
      </ScrollView>
      <View style={styles.bottom}>{item({ id: 'settings', label: 'Settings', icon: 'settings' })}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { backgroundColor: Colors.panel, borderRightWidth: 1, borderRightColor: Colors.line },
  scroll: { padding: Spacing.md, gap: Spacing.xs },
  brand: { alignItems: 'center', paddingBottom: Spacing.md, marginBottom: Spacing.xs, borderBottomWidth: 1, borderBottomColor: Colors.line },
  section: { marginTop: Spacing.lg, gap: Spacing.xs },
  heading: { ...Type.label, color: Colors.muted, paddingHorizontal: Spacing.md, marginBottom: Spacing.xs },
  divider: { height: 1, backgroundColor: Colors.line, marginVertical: Spacing.xs },
  item: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  itemNarrow: { justifyContent: 'center', paddingHorizontal: 0 },
  itemOn: { ...selectionGlow, backgroundColor: Colors.panel },
  label: { ...Type.small, fontSize: 14 },
  bottom: { padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.line },
});
