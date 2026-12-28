import { Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { useEditor } from '@/features/editor/EditorContext';
import { EXPORT_FORMATS, FORMAT_ORDER } from '@/features/editor/exportFormat';
import { formatBytes } from '@/features/sizes/targetSize';

import { styles } from './shared';

/** Phones only: saving the picture is a tool of its own there. On a computer the Export button is always beside the tools. */
export function ExportPanel() {
  const { image, doc, preset, format, setFormat, estimate, exporting, exportStep, exportLabel, exportHint, exportPhoto, cancelExport, copyPhoto, setTool } =
    useEditor();
  const size = estimate.estimating
    ? 'measuring the file…'
    : estimate.bytes === null
      ? null
      : `about ${formatBytes(estimate.bytes)}${doc.slides > 1 ? ' per slide' : ''}`;
  return (
    <>
      <PrimaryButton label={exportLabel} icon="download" disabled={!image || exporting} onPress={exportPhoto} accessibilityHint={exportHint} />
      {/* Once the files are being saved there is nothing left to stop. */}
      {exporting && exportStep === 'making' ? (
        <Button label="Cancel" variant="secondary" onPress={cancelExport} accessibilityHint="Stops making the file. Nothing is saved." />
      ) : null}
      {copyPhoto ? (
        <Button
          label="Copy"
          variant="secondary"
          disabled={!image || exporting}
          onPress={copyPhoto}
          accessibilityHint={`Copies a ${preset.width} by ${preset.height} PNG to the clipboard`}
        />
      ) : null}
      <View>
        <Label>Format</Label>
        <ChipRow>
          {FORMAT_ORDER.map((f) => (
            <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => setFormat(f)} />
          ))}
        </ChipRow>
      </View>
      <Text style={[styles.hint, { paddingBottom: 0 }]}>
        {`${preset.width} × ${preset.height} px${size ? `, ${size}` : ''}. Quality and file size are in Compress.`}
      </Text>
      <View style={styles.row}>
        <Chip label="Open Compress" selected={false} action onPress={() => setTool('compress')} />
      </View>
    </>
  );
}
