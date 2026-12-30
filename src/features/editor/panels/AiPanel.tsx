import { StyleSheet, Text, TextInput, View } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { IconButton } from '@/components/IconButton';
import { Button, Label } from '@/components/ui';
import { selectionGlow } from '@/components/gradient';
import { HoverPressable } from '@/components/HoverPressable';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { AiOp } from '@/features/ai';
import { RecaptchaNotice } from '@/features/ai/RecaptchaNotice';
import { ReportAiResult } from '@/features/ai/ReportAiResult';
import { useEditor } from '@/features/editor/EditorContext';

import { styles } from './shared';

const AI_TOOLS: { id: AiOp; label: string; blurb: string; field?: { label: string; placeholder: string } }[] = [
  {
    id: 'cutout',
    label: 'Remove background',
    blurb: 'Cuts out the people, animals or objects and leaves the rest see-through.',
  },
  {
    id: 'expand',
    label: 'AI Expand',
    blurb: 'Fills the whole frame by continuing your photo past its edges, instead of using a border.',
  },
  {
    id: 'background',
    label: 'Swap background',
    blurb: 'Keeps the people and objects and puts them in a new setting.',
    field: { label: 'New background', placeholder: 'A sunny beach at sunset' },
  },
  {
    id: 'remove',
    label: 'Remove object',
    blurb: 'Erases something from the photo and fills in the space.',
    field: { label: 'What should be removed?', placeholder: 'The red car on the left' },
  },
];

export function AiPanel() {
  const { image, label, aiOp, setAiOp, aiText, setAiText, aiBusy, aiUsage, runAi } = useEditor();
  const active = AI_TOOLS.find((t) => t.id === aiOp);
  return (
    <>
      <View style={local.tiles}>
        {AI_TOOLS.map((t) => {
          const on = aiOp === t.id;
          return (
            <HoverPressable
              key={t.id}
              accessibilityRole="button"
              hoverGlowRadius={!on ? Radius.tile : undefined}
              {...pressedProps(on)}
              onPress={() => {
                setAiOp(t.id);
                setAiText('');
              }}
              style={[local.tile, on && local.tileOn]}>
              <Text style={local.tileTitle}>{t.label}</Text>
              <Text style={local.tileBlurb}>{t.blurb}</Text>
            </HoverPressable>
          );
        })}
      </View>
      {aiOp === 'expand' && <Text style={styles.hint}>Expands to the {label} shape you picked in Resize & crop.</Text>}
      {aiOp === 'cutout' && <Text style={styles.hint}>Export as PNG or WebP to keep it see-through, or pick a new background in Background. Bright green things may be partly removed.</Text>}
      {active?.field && (
        <View>
          <Label>{active.field.label}</Label>
          <View style={{ justifyContent: 'center' }}>
            <TextInput
              value={aiText}
              onChangeText={setAiText}
              placeholder={active.field.placeholder}
              placeholderTextColor={Colors.muted}
              maxLength={200}
              style={styles.input}
              accessibilityLabel={active.field.label}
            />
            {aiText.length > 0 && (
              <View style={{ position: 'absolute', right: 4 }}>
                <IconButton icon="clearText" label="Clear text" tone="ghost" onPress={() => setAiText('')} />
              </View>
            )}
          </View>
        </View>
      )}
      <Button
        label={aiBusy ? 'Working… this can take a minute' : 'Apply with AI'}
        variant="secondary"
        onPress={runAi}
        disabled={!image || aiBusy}
      />
      <Text style={styles.hint}>
        {aiUsage ? `AI edits this month: ${aiUsage.used} of ${aiUsage.limit}. ` : ''}
        Your photo is sent to Google’s Gemini AI for this edit only. We don’t store it, and Google keeps it for a limited
        time to check for misuse. A failed edit isn’t counted.
      </Text>
      <RecaptchaNotice />
      <ReportAiResult op={aiOp} />
    </>
  );
}

const local = StyleSheet.create({
  tiles: { gap: Spacing.sm },
  tile: {
    minHeight: 44,
    padding: Spacing.md,
    gap: 2,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  tileOn: { ...selectionGlow, backgroundColor: Colors.raised, borderColor: Colors.chipOn },
  tileTitle: { color: Colors.white, fontSize: 16, fontWeight: '700' },
  tileBlurb: { color: Colors.muted, fontSize: 15, lineHeight: 22 },
});
