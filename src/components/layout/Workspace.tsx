import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { Colors, Layout, Spacing, Type } from '@/constants/theme';

import { IconButton } from '../IconButton';
import { AppFrame } from './AppFrame';
import { panelMaxHeightFor } from './layoutMode';
import type { NavId } from './nav';
import { useLayoutMode } from './useLayoutMode';

type WorkspaceProps = {
  title: string;
  onBack: () => void;
  headerRight: ReactNode;
  /** Undo at the top left of the preview. Left out until there is something to undo. */
  onUndo?: (() => void) | null;
  undoDisabled?: boolean;
  renderCanvas: (box: { w: number; h: number }) => ReactNode;
  /** Drawn across the preview pane, behind the canvas. */
  renderAmbience?: (box: { w: number; h: number }) => ReactNode;
  /** The size line: under the title on desktop, under the preview on a phone. */
  specBar: ReactNode;
  /** A button that goes with it. */
  specAction?: ReactNode;
  /** A question about it, across the preview's width. */
  notice?: ReactNode;
  /** The buttons float over the top corners of the preview, which then has their room too. */
  floating?: boolean;
  /** Which side-rail item to highlight on desktop. */
  active: NavId;
  /** Phone-only strip under the panel, such as the tool dock. */
  dock?: ReactNode;
  panel: ReactNode;
  /** Holds the panel still while fingers are on the preview: on Android a pinch reaching onto it would scroll it. */
  panelLocked?: boolean;
  actions: ReactNode;
  /** Drawn over the side panel on desktop, over the whole page on a phone. */
  overlay?: ReactNode;
  /** One line about what just happened. Read out when it changes. */
  status?: string | null;
  project?: string | null;
};

/**
 * Lays out the slots it is given and owns no editor state, so the open photo, tool and history
 * survive the window crossing 960 px (the parent stays mounted; only this layout changes).
 */
export function Workspace(p: WorkspaceProps) {
  const mode = useLayoutMode();
  const { height } = useWindowDimensions();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
  };

  const phone = mode === 'phone';
  const about = (
    <>
      <Text numberOfLines={2} accessibilityRole="header" style={[styles.title, phone && styles.titlePhone, p.floating && styles.titleFloating]}>
        {p.title}
      </Text>
      {phone ? null : p.specBar}
    </>
  );
  const header = (
    <View style={[styles.header, p.floating && styles.floating]} pointerEvents="box-none">
      <View style={[styles.left, !phone && styles.sideWide]} pointerEvents="box-none">
        <View style={styles.buttons}>
          <IconButton icon="back" label="Back" caption="Back" onPress={p.onBack} />
          {p.onUndo ? <IconButton icon="undo" label="Undo" caption="Undo" disabled={p.undoDisabled} onPress={p.onUndo} /> : null}
        </View>
        {/* The tip of the shape is in the middle, so the name goes under the buttons. A phone has no room for it there. */}
        {p.floating && !phone ? <View style={styles.aboutFloating}>{about}</View> : null}
      </View>
      <View style={styles.about}>{p.floating ? null : about}</View>
      <View style={[styles.right, !phone && styles.sideWide]} pointerEvents="box-none">
        {phone ? null : p.specAction}
        {p.headerRight}
      </View>
    </View>
  );
  const canvas = (
    <View style={styles.canvas} onLayout={onLayout}>
      {box.w > 0 && box.h > 0 ? (
        <>
          {p.renderAmbience?.(box)}
          {p.renderCanvas(box)}
        </>
      ) : null}
    </View>
  );
  // The live region stays in the page even when empty, because a screen reader announces a change inside
  // a region that was already there, not one that appears with its text.
  const status = (
    <View style={p.status ? styles.statusOn : undefined}>
      <View role="status" aria-live="polite">
        {p.status ? <Text style={styles.status}>{p.status}</Text> : null}
      </View>
    </View>
  );
  const actions = (
    <View style={[styles.actions, mode === 'phone' && styles.actionsPhone]}>
      {status}
      <View style={styles.actionsInner}>{p.actions}</View>
    </View>
  );

  if (mode === 'phone') {
    return (
      <AppFrame active={p.active} project={p.project}>
        <View style={styles.page}>
          <View style={styles.stage}>
            {p.floating ? null : header}
            {canvas}
            {p.floating ? header : null}
          </View>
          <View style={styles.spec}>
            <View style={styles.specText}>{p.specBar}</View>
            {p.specAction}
          </View>
          {p.notice}
          <ScrollView
            scrollEnabled={!p.panelLocked}
            style={{ maxHeight: panelMaxHeightFor(height), flexGrow: 0 }}
            contentContainerStyle={styles.panelPhone}>
            {p.panel}
          </ScrollView>
          {actions}
          {p.dock}
          {p.overlay}
        </View>
      </AppFrame>
    );
  }

  return (
    <AppFrame active={p.active} project={p.project}>
      <View style={styles.desktop}>
        <View style={styles.center}>
          {p.floating ? null : header}
          {canvas}
          {p.floating ? header : null}
          {p.notice}
        </View>
        <View style={styles.side}>
          <ScrollView style={styles.sideScroll} contentContainerStyle={styles.panelPad}>
            {p.panel}
          </ScrollView>
          {actions}
          {p.overlay}
        </View>
      </View>
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.ink },
  desktop: { flex: 1, flexDirection: 'row', backgroundColor: Colors.ink },
  center: { flex: 1, minWidth: 0 },
  side: { width: Layout.panelWidth, backgroundColor: Colors.panel, borderLeftWidth: 1, borderLeftColor: Colors.line },
  sideScroll: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  /** Drawn after the canvas, so its buttons stay on top. */
  floating: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'flex-start' },
  title: { ...Type.title, textAlign: 'center', color: Colors.white, fontSize: 22 },
  // Little room between the buttons, so a long name takes two lines instead of being cut off.
  titlePhone: { fontSize: 17, lineHeight: 20 },
  titleFloating: { textAlign: 'left', fontSize: 18 },
  about: { flex: 1, minWidth: 0 },
  aboutFloating: { maxWidth: 190, marginTop: Spacing.sm },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  // Both sides are as wide as each other, so the title stays centred when Undo appears: two captioned buttons and the
  // gap on a phone (52 + 8 + 52), Reset and Redo on desktop.
  left: { minWidth: 112 },
  right: { minWidth: 112, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: Spacing.sm },
  sideWide: { minWidth: 176 },
  stage: { flex: 1, minHeight: 0 },
  spec: { flexDirection: 'row', alignItems: 'center', paddingRight: Spacing.lg },
  specText: { flex: 1, minWidth: 0 },
  canvas: { flex: 1, minHeight: 0 },
  actionsPhone: { paddingVertical: Spacing.xs },
  panelPhone: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.md, gap: Spacing.md },
  panelPad: { padding: Spacing.lg, gap: Spacing.md },
  actions: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.line },
  actionsInner: { gap: Spacing.sm },
  statusOn: { marginBottom: Spacing.sm },
  status: { ...Type.small, color: Colors.muted },
});
