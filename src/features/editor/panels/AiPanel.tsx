import { Text, TextInput, View } from 'react-native';

import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { Colors } from '@/constants/theme';
import type { AiOp } from '@/features/ai';
import { ReportAiResult } from '@/features/ai/ReportAiResult';
import { MAX_ENLARGEABLE_MP, UPSCALE_FACTORS, scaleOf } from '@/features/ai/upscale';
import { useEditor } from '@/features/editor/EditorContext';

import { styles } from './shared';

const AI_TOOLS: { id: AiOp; label: string; blurb: string; field?: { label: string; placeholder: string } }[] = [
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
  {
    id: 'upscale',
    label: 'Enlarge',
    blurb: 'Makes your photo bigger with more pixels, using Google’s AI upscaler. Best for small or low-resolution photos. It adds size and detail, but it won’t fix every blur.',
  },
];

export function AiPanel() {
  const {
    image,
    label,
    photoW,
    photoH,
    aiOp,
    setAiOp,
    aiText,
    setAiText,
    aiBusy,
    aiUsage,
    upscaleFactors,
    chosenFactor,
    setUpscaleFactor,
    runAi,
  } = useEditor();
  return (
    <>
      <Label>AI tools</Label>
      <View style={styles.row}>
        {AI_TOOLS.map((t) => (
          <Chip key={t.id} label={t.label} selected={aiOp === t.id} onPress={() => setAiOp(t.id)} />
        ))}
      </View>
      <Text style={styles.aiText}>{AI_TOOLS.find((t) => t.id === aiOp)?.blurb}</Text>
      {aiOp === 'expand' && (
        <Text style={styles.hint}>Expands to the {label} shape you picked on the Size tab.</Text>
      )}
      {AI_TOOLS.find((t) => t.id === aiOp)?.field && (
        <>
          <Label>{AI_TOOLS.find((t) => t.id === aiOp)?.field?.label}</Label>
          <TextInput
            value={aiText}
            onChangeText={setAiText}
            placeholder={AI_TOOLS.find((t) => t.id === aiOp)?.field?.placeholder}
            placeholderTextColor={Colors.muted}
            maxLength={200}
            style={styles.input}
            accessibilityLabel={AI_TOOLS.find((t) => t.id === aiOp)?.field?.label}
          />
        </>
      )}
      {aiOp === 'upscale' &&
        (upscaleFactors.length > 0 ? (
          <>
            <Label>Enlarge by</Label>
            <ChipRow>
              {UPSCALE_FACTORS.filter((f) => upscaleFactors.includes(f.id)).map((f) => (
                <Chip key={f.id} label={f.label} selected={chosenFactor === f.id} onPress={() => setUpscaleFactor(f.id)} />
              ))}
            </ChipRow>
            {chosenFactor ? (
              <Text style={styles.hint}>
                {photoW} × {photoH} becomes {photoW * scaleOf(chosenFactor)} × {photoH * scaleOf(chosenFactor)}.
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.hint}>
            {image
              ? `This photo is already large (${((photoW * photoH) / 1_000_000).toFixed(1)} megapixels). Enlarging works on photos up to about ${MAX_ENLARGEABLE_MP} megapixels.`
              : 'Choose a photo first.'}
          </Text>
        ))}
      <Button
        label={aiBusy ? 'Working… this can take a minute' : aiOp === 'upscale' ? 'Enlarge photo' : 'Apply with AI'}
        onPress={runAi}
        disabled={!image || aiBusy || (aiOp === 'upscale' && !chosenFactor)}
      />
      <Text style={styles.hint}>
        {aiUsage ? `AI edits this month: ${aiUsage.used} of ${aiUsage.limit}. ` : ''}
        {aiOp === 'upscale'
          ? 'Your photo is sent to Google Cloud’s Vertex AI to be enlarged. We don’t store it, and Google may keep it for a limited time to check for misuse. This uses one AI edit, and a failed one isn’t counted.'
          : 'Your photo is sent to Google’s Gemini AI for this edit only. We don’t store it, and Google keeps it for a limited time to check for misuse. A failed edit isn’t counted.'}
      </Text>
      <ReportAiResult op={aiOp} />
    </>
  );
}
