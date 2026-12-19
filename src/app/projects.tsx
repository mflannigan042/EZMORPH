import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { recentExports } from '@/features/projects/recents';
import { deleteProject, listProjects } from '@/features/projects/store';
import type { ProjectMeta } from '@/features/projects/types';
import { useSession } from '@/lib/session';
import { videoToolAvailable } from '@/features/video/resizeVideo';

function when(ms: number): string {
  return new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/**
 * Saved projects on this device. Every photo chosen in the editor becomes a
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
        setError('Projects can’t be saved on this device or browser right now.');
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
    } catch {
      setError('That project couldn’t be deleted. Please try again.');
    }
    refresh();
  };

  const recent = projects ? recentExports(projects) : [];

  const back = () => (router.canGoBack() ? router.back() : router.replace('/editor'));

  return (
    <SafeAreaView role="main" style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.head}>
        <Text style={styles.title}>Projects</Text>
        <Button label="Back to editor" variant="ghost" onPress={back} />
      </View>
      <Text style={styles.note}>
        Every photo you choose is saved here as you edit, on this device only. Tap a project to keep editing.
      </Text>
      <View style={styles.tools}>
        <Button label="New collage" variant="ghost" onPress={() => router.push('/collage')} />
        <Button label="Batch edit photos" variant="ghost" onPress={() => router.push('/batch')} />
        {videoToolAvailable ? <Button label="Resize a video" variant="ghost" onPress={() => router.push('/video')} /> : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {recent.length > 0 ? (
        <View style={styles.recent}>
          <Text style={styles.recentTitle}>Recent exports</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.recentRow}>
            {recent.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`Edit again, ${p.label || 'Photo'}, exported ${when(p.exportedAt)}`}
                onPress={() => open(p.id)}
                style={styles.recentCard}>
                <View style={styles.recentThumb}>
                  {p.thumb ? (
                    <Image source={{ uri: p.thumb }} style={styles.thumb} resizeMode="contain" />
                  ) : (
                    <Text style={styles.noThumb}>No preview</Text>
                  )}
                </View>
                <Text style={styles.cardLabel} numberOfLines={1}>
                  {p.label || 'Photo'}
                </Text>
                <Text style={styles.cardDate}>{when(p.exportedAt)}</Text>
                <Text style={styles.editAgain}>Edit again</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.grid}>
        {projects === null ? null : projects.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No projects yet</Text>
            <Text style={styles.note}>Choose a photo in the editor and it will appear here.</Text>
            <Button label="Choose a photo" onPress={back} />
          </View>
        ) : (
          projects.map((p) => (
            <View key={p.id} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open project, ${p.label}, edited ${when(p.updatedAt)}`}
                onPress={() => open(p.id)}
                style={styles.thumbWrap}>
                {p.thumb ? (
                  <Image source={{ uri: p.thumb }} style={styles.thumb} resizeMode="contain" />
                ) : (
                  <Text style={styles.noThumb}>No preview</Text>
                )}
              </Pressable>
              <Text style={styles.cardLabel} numberOfLines={1}>
                {p.label || 'Photo'}
              </Text>
              <Text style={styles.cardDate}>{when(p.updatedAt)}</Text>
              {confirming === p.id ? (
                <View style={styles.confirm}>
                  <Chip label="Delete" selected onPress={() => remove(p.id)} />
                  <Chip label="Keep" selected={false} onPress={() => setConfirming(null)} />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete project, ${p.label}`}
                  onPress={() => setConfirming(p.id)}
                  style={styles.deleteBtn}>
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  title: { ...Type.title, color: Colors.cream },
  note: { color: Colors.muted, lineHeight: 20, paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  error: { color: Colors.danger, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    padding: Spacing.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  empty: { width: '100%', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.xxl },
  emptyTitle: { ...Type.title, color: Colors.cream },
  card: {
    width: 160,
    backgroundColor: Colors.panel,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.sm,
  },
  thumbWrap: {
    height: 140,
    borderRadius: Radius.sm,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: '100%' },
  noThumb: { color: Colors.muted, fontSize: 12 },
  cardLabel: { color: Colors.cream, fontWeight: '700', fontSize: 13, marginTop: Spacing.sm },
  cardDate: { color: Colors.muted, fontSize: 12, marginTop: 2 },
  confirm: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.sm },
  recent: { paddingTop: Spacing.md, width: '100%', maxWidth: 960, alignSelf: 'center' },
  recentTitle: { ...Type.title, color: Colors.cream, fontSize: 16, paddingHorizontal: Spacing.lg },
  recentRow: { gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xs },
  recentCard: {
    width: 120,
    backgroundColor: Colors.panel,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.sm,
  },
  recentThumb: {
    height: 90,
    borderRadius: Radius.sm,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  editAgain: { color: Colors.ember, fontWeight: '700', fontSize: 13, marginTop: Spacing.xs },
  deleteBtn: { minHeight: 44, justifyContent: 'center' },
  deleteText: { color: Colors.danger, fontWeight: '700', fontSize: 13 },
});
