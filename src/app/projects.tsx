import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/IconButton';
import { HoverPressable } from '@/components/HoverPressable';
import { AppFrame } from '@/components/layout/AppFrame';
import { Button, Chip } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { clearCurrentPhoto } from '@/features/current/currentPhoto';
import { projectTitle } from '@/features/projects/name';
import { recentExports } from '@/features/projects/recents';
import { deleteProject, listProjects } from '@/features/projects/store';
import type { ProjectMeta } from '@/features/projects/types';
import { videoToolAvailable } from '@/features/video/resizeVideo';
import { useSession } from '@/lib/session';

function when(ms: number): string {
  return new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/**
 * My images: saved projects on this device. Every photo chosen in the editor becomes a
 * project and saves itself as it's edited; tap one to keep editing.
 */
export default function Projects() {
  const router = useRouter();
  const { user } = useSession();
  const owner = user?.id ?? null;
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!owner) return;
    listProjects(owner)
      .then((list) => {
        setProjects(list);
        setError(null);
      })
      .catch(() => {
        setProjects([]);
        setError('Your images can’t be saved on this device or browser right now.');
      });
  }, [owner]);

  // Reload whenever the screen comes back into view (the editor may have saved since).
  useFocusEffect(refresh);

  const open = (id: string) => router.dismissTo({ pathname: '/editor', params: { project: id } });

  const remove = async (id: string) => {
    if (!owner) return;
    setConfirming(null);
    try {
      await deleteProject(owner, id);
      clearCurrentPhoto(owner, id);
    } catch {
      setError('That image couldn’t be deleted. Please try again.');
    }
    refresh();
  };

  const recent = projects ? recentExports(projects) : [];

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <AppFrame active="projects">
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.head}>
          <IconButton icon="back" label="Back" onPress={back} />
          <Text style={styles.title} accessibilityRole="header">
            My images
          </Text>
        </View>
        <ScrollView contentContainerStyle={styles.page}>
          <Text style={styles.note}>
            Every photo you choose is saved here as you edit, on this device only. Tap one to keep editing.
          </Text>
          <View style={styles.tools}>
            <Button label="New collage" variant="ghost" onPress={() => router.push('/collage')} />
            <Button label="Batch edit photos" variant="ghost" onPress={() => router.push('/batch')} />
            {videoToolAvailable ? (
              <Button label="Resize a video" variant="ghost" onPress={() => router.push('/video')} />
            ) : null}
          </View>
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          {recent.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Recent exports</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.recentRow}>
                {recent.map((p) => (
                  <HoverPressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit again, ${projectTitle(p)}, exported ${when(p.exportedAt)}`}
                    hoverGlowRadius={Radius.tile}
                    onPress={() => open(p.id)}
                    style={styles.recentCard}>
                    <Thumb uri={p.thumb} size={RECENT_SIZE} />
                    <Text style={styles.cardLabel} numberOfLines={1}>
                      {projectTitle(p)}
                    </Text>
                    <Text style={styles.cardDate}>{when(p.exportedAt)}</Text>
                    <Text style={styles.editAgain}>Edit again</Text>
                  </HoverPressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.section}>
            {projects && projects.length > 0 ? <Text style={styles.sectionTitle}>All images</Text> : null}
            <View style={styles.grid}>
              {projects === null ? null : projects.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.emptyTitle}>No images yet</Text>
                  <Text style={styles.emptyNote}>Choose a photo in the editor and it will appear here.</Text>
                  <Button label="Choose a photo" onPress={back} />
                </View>
              ) : (
                projects.map((p) => (
                  <View key={p.id} style={styles.card}>
                    <HoverPressable
                      accessibilityRole="button"
                      accessibilityLabel={`Open, ${projectTitle(p)}, ${p.label || 'Photo'}, edited ${when(p.updatedAt)}`}
                      hoverGlowRadius={Radius.md}
                      onPress={() => open(p.id)}>
                      <Thumb uri={p.thumb} size={TILE_SIZE} />
                    </HoverPressable>
                    <Text style={styles.cardLabel} numberOfLines={1}>
                      {projectTitle(p)}
                    </Text>
                    {p.label && p.label !== 'Photo' ? (
                      <Text style={styles.cardDate} numberOfLines={1}>
                        {p.label}
                      </Text>
                    ) : null}
                    <Text style={styles.cardDate}>{when(p.updatedAt)}</Text>
                    {confirming === p.id ? (
                      <View style={styles.confirm}>
                        <Chip label="Delete" selected onPress={() => remove(p.id)} />
                        <Chip label="Keep" selected={false} action onPress={() => setConfirming(null)} />
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Delete image, ${projectTitle(p)}`}
                        onPress={() => setConfirming(p.id)}
                        style={styles.deleteBtn}>
                        <Text style={styles.deleteText}>Delete</Text>
                      </Pressable>
                    )}
                  </View>
                ))
              )}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppFrame>
  );
}

const TILE_SIZE = 140;
const RECENT_SIZE = 120;

/** The saved preview, cropped square for the grid. */
function Thumb({ uri, size }: { uri: string | null; size: number }) {
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Text style={styles.noThumb}>No preview</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  title: { ...Type.title, color: Colors.cream },
  page: { width: '100%', maxWidth: 960, alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  note: { color: Colors.muted, fontSize: 16, lineHeight: 23 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  error: { color: Colors.danger },
  section: { gap: Spacing.sm },
  sectionTitle: { ...Type.title, color: Colors.cream, fontSize: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  empty: { width: '100%', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.xl },
  emptyTitle: { ...Type.title, color: Colors.cream },
  emptyNote: { color: Colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  card: {
    width: TILE_SIZE + Spacing.sm * 2,
    backgroundColor: Colors.panel,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.sm,
  },
  thumb: {
    borderRadius: Radius.md,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  noThumb: { color: Colors.muted, fontSize: 14 },
  cardLabel: { color: Colors.cream, fontWeight: '700', fontSize: 15, marginTop: Spacing.sm },
  cardDate: { color: Colors.muted, fontSize: 14, marginTop: 2 },
  confirm: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.sm },
  recentRow: { gap: Spacing.md, paddingBottom: Spacing.xs },
  recentCard: {
    width: RECENT_SIZE + Spacing.sm * 2,
    backgroundColor: Colors.panel,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.sm,
  },
  editAgain: { color: Colors.cream, fontWeight: '700', fontSize: 15, marginTop: Spacing.xs, textDecorationLine: 'underline' },
  deleteBtn: { minHeight: 44, justifyContent: 'center' },
  deleteText: { color: Colors.danger, fontWeight: '700', fontSize: 15 },
});
