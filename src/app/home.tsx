import { Asset } from 'expo-asset';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import '@/components/focusRing';
import { IconButton } from '@/components/IconButton';
import { Icon, type IconName } from '@/components/Icon';
import { HoverPressable } from '@/components/HoverPressable';
import { usePremiumPrompt } from '@/components/PremiumPrompt';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { RecentRow } from '@/components/home/RecentRow';
import { ToolTile } from '@/components/home/ToolTile';
import { UploadCard } from '@/components/home/UploadCard';
import { Button } from '@/components/ui';
import { GlowLogo } from '@/components/LogoGlow';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { readCurrentPhoto } from '@/features/current/currentPhoto';
import { startDocFor } from '@/features/editor/doc';
import { isLocked, isPremiumTool, isToolId, type ToolId } from '@/features/editor/tools';
import { usePhotoPicker } from '@/features/import/usePhotoPicker';
import { recentExports, type ExportedProject } from '@/features/projects/recents';
import { createProject, listProjects } from '@/features/projects/store';
import { videoToolAvailable } from '@/features/video/resizeVideo';
import { useSession } from '@/lib/session';

const SAMPLE = require('@/assets/images/sample.jpg');

type Tile = { icon: IconName; label: string; hint: string; go: { tool: ToolId; sub?: string } | { page: '/collage' | '/batch' | '/video' } };

const TILES: Tile[] = [
  { icon: 'resize', label: 'Resize', hint: 'Set an exact size', go: { tool: 'resize' } },
  { icon: 'crop', label: 'Crop', hint: 'Trim to a shape', go: { tool: 'resize', sub: 'crop' } },
  { icon: 'compress', label: 'Compress', hint: 'Shrink the file', go: { tool: 'compress' } },
  { icon: 'upscale', label: 'Upscale', hint: 'Enlarge up to 4x', go: { tool: 'upscale' } },
  { icon: 'sparkles', label: 'AI edit', hint: 'Expand or swap a background', go: { tool: 'ai' } },
  { icon: 'collage', label: 'Collage', hint: 'Combine photos in a grid', go: { page: '/collage' } },
  { icon: 'batch', label: 'Batch edit', hint: 'Resize many at once', go: { page: '/batch' } },
  { icon: 'video', label: 'Video', hint: 'Resize and trim a video', go: { page: '/video' } },
  { icon: 'border', label: 'Border', hint: 'Add a frame or round corners', go: { tool: 'border' } },
];

/** The web file dialog can't say it was cancelled, so a tile's tool is forgotten after this long. */
const PENDING_MS = 2 * 60 * 1000;
/** Below this window width the quick tools go two across, so their labels aren't squeezed. */
const NARROW_WIDTH = 360;

/** Where a photo comes in: pick or drop one, jump straight into a tool, or reopen a recent export. */
export default function Home() {
  const router = useRouter();
  const desktop = useLayoutMode() === 'desktop';
  const { width } = useWindowDimensions();
  const { user, isPaid } = useSession();
  const askForPlan = usePremiumPrompt();
  const owner = user?.id ?? null;
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Tagged with its owner so a different user signing in never sees the last user's exports.
  const [recent, setRecent] = useState<{ owner: string; list: ExportedProject[] } | null>(null);
  // The tool a tile asked for, used by the next photo that arrives. Drop, paste and share arrive with none.
  const pending = useRef<{ tool?: ToolId; sub?: string; at?: number }>({});
  // Home stays mounted under the editor, so only the focused screen may take a dropped, pasted or shared photo.
  const focused = useRef(false);
  // A ref, not `busy`: the picker's listeners hold older renders, so state would read stale.
  const saving = useRef(false);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );

  // Reload when the screen comes back into view: the editor may have exported since.
  useFocusEffect(
    useCallback(() => {
      if (!owner) return;
      let live = true;
      listProjects(owner)
        .then((list) => live && setRecent({ owner, list: recentExports(list) }))
        .catch(() => {});
      return () => {
        live = false;
      };
    }, [owner]),
  );
  const recents = recent && recent.owner === owner ? recent.list : [];
  const current = readCurrentPhoto(owner);

  const openPhoto = async (uri: string, warning: string | null, name?: string) => {
    if (!focused.current || saving.current) return;
    const { tool, sub, at = 0 } = pending.current;
    pending.current = {};
    const fresh = Date.now() - at < PENDING_MS;
    if (!owner) {
      setStatus('You’re signed out. Sign in again to open a photo.');
      return;
    }
    setStatus(null);
    saving.current = true;
    setBusy(true);
    try {
      const [wantTool, wantSub] = fresh ? [tool, sub] : [undefined, undefined];
      const p = await createProject(owner, uri, { doc: startDocFor(wantTool, wantSub), label: 'Photo', name });
      router.push({
        pathname: '/editor',
        params: {
          project: p.meta.id,
          ...(wantTool ? { tool: wantTool } : {}),
          ...(wantSub ? { sub: wantSub } : {}),
          ...(warning ? { notice: warning } : {}),
        },
      });
    } catch {
      setStatus('This photo couldn’t be saved on this device. Check that there is free space and try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const fail = (message: string) => {
    if (!focused.current) return;
    pending.current = {};
    setStatus(message);
  };

  const picker = usePhotoPicker(openPhoto, fail);

  const start = async (tool?: ToolId, sub?: string, camera = false) => {
    // The paid tools' buttons are locked on Free. An address that asks for one shows the plans instead.
    if (tool && isLocked(tool, isPaid)) {
      router.push('/paywall');
      return;
    }
    pending.current = { tool, sub, at: Date.now() };
    try {
      await (camera ? picker.camera() : picker.choose());
    } catch {
      pending.current = {};
      setStatus('That photo couldn’t be opened. Please try another.');
    }
    // A phone's picker returns only once its photo has arrived or been dismissed. The web dialog returns at once,
    // so there the request stays until its photo arrives, a drop or paste replaces it, or PENDING_MS runs out.
    if (picker.canCamera) pending.current = {};
  };

  // A photo dropped or pasted on the web didn't come from a tile, so it must not inherit a cancelled dialog's tool.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const forget = () => {
      pending.current = {};
    };
    window.addEventListener('drop', forget, true);
    window.addEventListener('paste', forget, true);
    return () => {
      window.removeEventListener('drop', forget, true);
      window.removeEventListener('paste', forget, true);
    };
  }, []);

  const trySample = async () => {
    pending.current = {};
    try {
      const asset = Asset.fromModule(SAMPLE);
      await asset.downloadAsync();
      await openPhoto(asset.localUri ?? asset.uri, null, 'Sample photo');
    } catch {
      setStatus('The sample photo couldn’t be opened. Please try again.');
    }
  };

  // A tool picked in the side rail with no photo open: ask for a photo, then open that tool.
  const { start: want } = useLocalSearchParams<{ start?: string }>();
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!want || asked.current === want || !isToolId(want)) return;
    asked.current = want;
    router.setParams({ start: undefined } as never);
    void start(want);
  });
  useEffect(() => {
    if (!want) asked.current = null;
  }, [want]);

  // A tool works on the current photo. A new one is imported with the upload card above.
  const go = (t: Tile) => {
    if ('page' in t.go) {
      router.push(t.go.page);
      return;
    }
    const { tool, sub } = t.go;
    if (isLocked(tool, isPaid)) {
      askForPlan(tool === 'upscale' ? 'upscale' : 'ai');
      return;
    }
    if (!current) void start(tool, sub);
    else router.push({ pathname: '/editor', params: { project: current, tool, ...(sub ? { sub } : {}) } });
  };

  // Video is left out where this device can't resize it.
  const tiles = TILES.filter((t) => videoToolAvailable || !('page' in t.go && t.go.page === '/video'));
  // Eight tiles go four across, nine go three across, so no row is left nearly empty.
  const perRow = width < NARROW_WIDTH ? 2 : tiles.length % 4 === 0 ? 4 : 3;
  const rows = Array.from({ length: Math.ceil(tiles.length / perRow) }, (_, i) => tiles.slice(i * perRow, (i + 1) * perRow));

  return (
    // No side rail here: Home is the way in, and the current photo waits until the person goes back to it.
    <View role="main" style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.column, desktop && styles.columnDesktop]}>
            <View style={styles.bar}>
              <GlowLogo size={22} most={170} />
              <View style={styles.barButtons}>
                <IconButton icon="images" label="My images" onPress={() => router.push('/projects')} />
                <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
              </View>
            </View>
            {desktop ? (
              <Text style={styles.heading} accessibilityRole="header">
                Start with a photo
              </Text>
            ) : null}
            {current ? (
              <Button label="Continue editing your photo" onPress={() => router.push({ pathname: '/editor', params: { project: current } })} />
            ) : null}

            <UploadCard
              dragging={picker.dragging}
              canCamera={picker.canCamera}
              busy={busy}
              onChoose={() => void start()}
              onCamera={() => void start(undefined, undefined, true)}
            />
            {status ? (
              <Text style={styles.status} accessibilityLiveRegion="polite">
                {status}
              </Text>
            ) : null}
            <HoverPressable
              accessibilityRole="button"
              accessibilityLabel="Try a sample photo"
              aria-disabled={busy}
              disabled={busy}
              hoverGlowRadius={Radius.md}
              onPress={() => void trySample()}
              style={styles.sampleBox}>
              <Text style={styles.sample}>Try a sample photo</Text>
            </HoverPressable>

            <Text style={styles.section} accessibilityRole="header">
              Quick tools
            </Text>
            <View style={styles.grid}>
              {rows.map((row) => (
                <View key={row[0].label} style={styles.gridRow}>
                  {row.map((t) => (
                    <ToolTile
                      key={t.label}
                      icon={t.icon}
                      label={t.label}
                      hint={desktop ? t.hint : undefined}
                      disabled={busy}
                      premium={'tool' in t.go && isPremiumTool(t.go.tool)}
                      locked={'tool' in t.go && isLocked(t.go.tool, isPaid)}
                      onPress={() => go(t)}
                    />
                  ))}
                  {/* An empty cell keeps a short last row's tiles the same width as the rows above. */}
                  {Array.from({ length: perRow - row.length }, (_, i) => (
                    <View key={i} style={styles.filler} />
                  ))}
                </View>
              ))}
            </View>

            {!isPaid ? (
              <View style={styles.premiumNote}>
                <Icon name="star" size={16} color={Colors.premium} />
                <Text style={styles.premiumText}>Paid plans only</Text>
                <Button label="See plans" variant="ghost" small onPress={() => router.push('/paywall')} />
              </View>
            ) : null}

            {recents.length > 0 ? (
              <>
                <Text style={styles.section} accessibilityRole="header">
                  Recent exports
                </Text>
                <RecentRow items={recents} onOpen={(id) => router.push({ pathname: '/editor', params: { project: id } })} />
              </>
            ) : null}

            <Text style={styles.privacy}>
              Ordinary editing stays on this device. Only an AI edit sends a photo, and only for that edit.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  scroll: { flexGrow: 1, alignItems: 'center', padding: Spacing.lg, paddingBottom: Spacing.xxl },
  column: { width: '100%', gap: Spacing.lg },
  columnDesktop: { maxWidth: 960, paddingTop: Spacing.lg },
  heading: { ...Type.hero, color: Colors.cream },
  bar: { alignItems: 'center' },
  barButtons: { position: 'absolute', right: 0, top: 0, flexDirection: 'row', gap: Spacing.sm },
  status: { ...Type.small, color: Colors.danger },
  sampleBox: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md },
  sample: { ...Type.small, fontSize: 16, color: Colors.muted, textDecorationLine: 'underline' },
  section: { ...Type.title, fontSize: 19, color: Colors.cream, marginTop: Spacing.sm },
  grid: { gap: Spacing.sm },
  gridRow: { flexDirection: 'row', gap: Spacing.sm },
  filler: { flex: 1 },
  premiumNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  premiumText: { ...Type.small, color: Colors.muted },
  privacy: { ...Type.small, fontWeight: '400', color: Colors.muted, textAlign: 'center', marginTop: Spacing.md },
});
