import { StyleSheet, Text, View } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { CompareSwitch } from '@/components/CompareSlider';
import { selectionGlow } from '@/components/gradient';
import { HoverPressable } from '@/components/HoverPressable';
import { Button, Label } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { RecaptchaNotice } from '@/features/ai/RecaptchaNotice';
import { ReportAiResult } from '@/features/ai/ReportAiResult';
import { MAX_ENLARGEABLE_MP, UPSCALE_FACTORS, scaleOf } from '@/features/ai/upscale';
import { useEditor } from '@/features/editor/EditorContext';

import { styles } from './shared';

/** Enlarges the photo 2x to 4x with the AI upscaler; a finished result opens as the photo and can be compared with the one before. */
export function UpscalePanel() {
  const { image, photoW, photoH, aiBusy, aiUsage, upscaleFactors, chosenFactor, setUpscaleFactor, runUpscale, upscaleDone, compare, setCompare } =
    useEditor();
  return (
    <>
      {upscaleFactors.length > 0 ? (
        <>
          <Label>Enlarge by</Label>
          <View style={local.cards}>
            {UPSCALE_FACTORS.filter((f) => upscaleFactors.includes(f.id)).map((f) => {
              const on = chosenFactor === f.id;
              const dims = `${photoW * scaleOf(f.id)} × ${photoH * scaleOf(f.id)} px`;
              return (
                <HoverPressable
                  key={f.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.label}, ${dims}`}
                  hoverGlowRadius={!on ? Radius.tile : undefined}
                  {...pressedProps(on)}
                  onPress={() => setUpscaleFactor(f.id)}
                  style={[local.card, on && local.cardOn]}>
                  <Text style={local.cardTitle}>{f.label}</Text>
                  <Text style={local.cardDims}>{dims}</Text>
                </HoverPressable>
              );
            })}
          </View>
        </>
      ) : (
        <Text style={styles.hint}>
          {image
            ? `This photo is already large (${((photoW * photoH) / 1_000_000).toFixed(1)} megapixels). Enlarging works on photos up to about ${MAX_ENLARGEABLE_MP} megapixels.`
            : 'Choose a photo first.'}
        </Text>
      )}
      <Button
        label={aiBusy ? 'Working… this can take a minute' : 'Enlarge photo'}
        variant="secondary"
        onPress={runUpscale}
        disabled={!image || aiBusy || !chosenFactor}
      />
      {upscaleDone ? (
        <CompareSwitch label="Compare" hint="Before on the left, after on the right." value={compare} onChange={setCompare} />
      ) : null}
      <Text style={styles.hint}>
        {aiUsage ? `AI edits this month: ${aiUsage.used} of ${aiUsage.limit}. ` : ''}
        Your photo is sent to Google Cloud’s Vertex AI to be enlarged. We don’t store it, and Google may keep it for a
        limited time to check for misuse. This uses one AI edit, and a failed one isn’t counted.
      </Text>
      <RecaptchaNotice />
      <ReportAiResult op="upscale" />
    </>
  );
}

const local = StyleSheet.create({
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: {
    minWidth: 96,
    minHeight: 44,
    flexGrow: 1,
    padding: Spacing.md,
    gap: 2,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  cardOn: { ...selectionGlow, backgroundColor: Colors.raised, borderColor: Colors.chipOn },
  cardTitle: { color: Colors.cream, fontSize: 19, fontWeight: '700' },
  cardDims: { color: Colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
});
