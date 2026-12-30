import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { readCurrentPhoto } from '@/features/current/currentPhoto';
import { isLocked, isPremiumTool } from '@/features/editor/tools';
import { videoToolAvailable } from '@/features/video/resizeVideo';
import { useSession } from '@/lib/session';

import { selectionGlow } from '../gradient';
import { currentProps } from '../a11y';
import { Icon, type IconName } from '../Icon';
import { GlowOverlay } from '../GlowOverlay';
import { HoverPressable } from '../HoverPressable';
import { usePremiumPrompt } from '../PremiumPrompt';
import { PremiumMark, premiumLabel } from '../PremiumMark';
import { GlowLogo } from '../LogoGlow';
import '../focusRing';
import { railWidthFor } from './layoutMode';
import { TOOLS, railAction, routeFor, type NavId } from './nav';
import { INNER_ID, STILL_ID, WAVE_ID, useWave } from './useWave';
import { steady } from '../steady';

type Item = { id: NavId; label: string; icon: IconName };

const TOP: Item[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'projects', label: 'My images', icon: 'images' },
];
const CREATE: Item[] = [
  { id: 'batch', label: 'Batch edit', icon: 'batch' },
  { id: 'collage', label: 'Collage', icon: 'collage' },
  // Hidden where this device can't resize video, as in the rest of the app.
  ...(videoToolAvailable ? [{ id: 'video' as const, label: 'Video', icon: 'video' as const }] : []),
];
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: 'TOOLS', items: TOOLS.filter((t) => t.group === 'tools') },
  { title: 'STYLE', items: TOOLS.filter((t) => t.group === 'style') },
  { title: 'CREATE', items: CREATE },
];

function SideRailFace({ active, project }: { active: NavId; project?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = useGlobalSearchParams<{ project?: string }>().project;
  const { width } = useWindowDimensions();
  const { user, isPaid } = useSession();
  const askForPlan = usePremiumPrompt();
  const owner = user?.id ?? null;
  const railWidth = railWidthFor(width);
  const wide = railWidth === 232;
  // The buttons are narrower by as much as they can move, so none leaves the rail. Home, My images and Settings stay put.
  const reach = wide ? 18 : 6;
  const wave = useWave(reach, active);

  const item = ({ id, label, icon }: Item) => {
    const on = id === active;
    const premium = isPremiumTool(id);
    const locked = isLocked(id, isPaid);
    return (
      <HoverPressable
        key={id}
        accessibilityRole="button"
        accessibilityLabel={premiumLabel(label, premium, locked)}
        hoverGlowRadius={!on ? Radius.md : undefined}
        {...currentProps(on)}
        onPress={() => {
          if (locked) return askForPlan(id === 'upscale' ? 'upscale' : 'ai');
          // Away from the editor, a tool opens on the current photo instead of asking for a new one.
          const photo = project ?? readCurrentPhoto(owner);
          const action = railAction(pathname, current, id, photo);
          if (action === 'setParams') router.setParams({ tool: id });
          else if (action === 'start') router.navigate({ pathname: '/home', params: { start: id } } as never, { dangerouslySingular: true });
          else if (action === 'navigate') router.navigate(routeFor(id, photo) as never, { dangerouslySingular: true });
          // Returns to the editor if it is already open, so there is never a second, out-of-date copy.
          else router.dismissTo(routeFor(id, photo) as never);
        }}
        style={[styles.item, !wide && styles.itemNarrow, on && styles.itemOn]}>
        {({ pressed }) => (
          <>
            {pressed && !on ? <GlowOverlay radius={Radius.md} /> : null}
            <View nativeID={`${INNER_ID}${id}`} style={[styles.inner, locked && styles.locked]}>
              <Icon name={icon} size={22} color={on ? Colors.white : Colors.muted} />
              {wide ? <Text style={styles.label}>{label}</Text> : null}
            </View>
            {premium ? <PremiumMark locked={locked} size={wide ? 16 : 12} corners={!wide} style={wide && styles.mark} /> : null}
          </>
        )}
      </HoverPressable>
    );
  };

  return (
    <View ref={wave} role="navigation" aria-label="Main" style={[styles.rail, { width: railWidth }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {railWidth > 100 ? (
          <View style={styles.brand}>
            <GlowLogo size={16} flat />
          </View>
        ) : null}
        {TOP.map((i) => (
          <View key={i.id} nativeID={`${STILL_ID}${i.id}`}>
            {item(i)}
          </View>
        ))}
        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.section}>
            {wide ? <Text style={styles.heading}>{s.title}</Text> : <View style={styles.divider} />}
            {s.items.map((i) => (
              <View key={i.id} nativeID={`${WAVE_ID}${i.id}`} style={{ marginRight: reach }}>
                {item(i)}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={styles.bottom}>
        <View nativeID={`${STILL_ID}settings`}>{item({ id: 'settings', label: 'Settings', icon: 'settings' })}</View>
      </View>
    </View>
  );
}

export const SideRail = steady(SideRailFace);

const styles = StyleSheet.create({
  rail: { backgroundColor: Colors.panel, borderRightWidth: 1, borderRightColor: Colors.line },
  scroll: { padding: Spacing.md, gap: Spacing.xs },
  brand: { alignItems: 'center', marginTop: -Spacing.sm, marginBottom: Spacing.xs, borderBottomWidth: 1, borderBottomColor: Colors.line },
  section: { marginTop: Spacing.lg, gap: Spacing.xs },
  heading: { ...Type.label, color: Colors.white, paddingHorizontal: Spacing.md, marginBottom: Spacing.xs },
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
  inner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  itemNarrow: { justifyContent: 'center', paddingHorizontal: 0 },
  itemOn: { ...selectionGlow, backgroundColor: Colors.panel },
  label: { fontSize: 17, fontWeight: '700', color: Colors.white },
  locked: { opacity: 0.7 },
  mark: { marginLeft: 'auto' },
  bottom: { padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.line },
});
