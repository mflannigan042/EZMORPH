import { StyleSheet, Text } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import type { ExportFormat } from '@/features/editor/exportFormat';
import { specLine } from '@/features/export/spec';
import { steady } from './steady';

/**
 * The line under the preview that always says what will be saved:
 * `1080 × 1350 px · 4:5 · JPG 92% · ≈ 420 KB`. While a new size is being measured it says so
 * instead of showing the old one.
 */
function SpecBarFace({
  width,
  height,
  format,
  quality,
  bytes,
  slides,
  estimating = false,
  photo,
}: {
  width: number;
  height: number;
  format: ExportFormat;
  quality: number | null;
  bytes: number | null;
  slides?: number;
  estimating?: boolean;
  /** The open photo's own size, for a tool that works on that. Left out of the line when it is also the saved size. */
  photo?: string;
}) {
  const line = specLine({ width, height, format, quality, bytes: estimating ? null : bytes, slides, photo });
  return (
    <Text style={styles.text} accessibilityLiveRegion="polite">
      {estimating ? `${line} · Estimating…` : line}
    </Text>
  );
}

export const SpecBar = steady(SpecBarFace);

const styles = StyleSheet.create({
  text: {
    color: Colors.muted,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    // A long line (carousel, estimating) wraps instead of being cut; the minimum keeps the canvas from jumping.
    minHeight: 34,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
});
