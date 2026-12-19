import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { AccountError } from '@/lib/account';

import { reportAiResult, REPORT_REASONS, type AiOp } from './index';

/**
 * "Report an AI result" panel for the AI tab. Google Play requires apps that make AI content to let
 * people report offensive results without leaving the app. Only the tool, the reason and a short
 * note are sent; the photo never is.
 */
export function ReportAiResult({ op }: { op: AiOp }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]['id'] | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = async () => {
    if (!reason || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await reportAiResult({ op, reason, note: note.trim() });
      setSent(true);
      setNote('');
      setReason(null);
      setMessage('Thank you. We received your report and will review it.');
    } catch (err) {
      setMessage(err instanceof AccountError ? err.message : 'The report didn’t send. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <Button
        label={sent ? 'Report another AI result' : 'Report an AI result'}
        variant="ghost"
        onPress={() => {
          setOpen(true);
          setSent(false);
          setMessage(null);
        }}
      />
    );
  }

  return (
    <View style={styles.panel}>
      <Label>Report an AI result</Label>
      <Text style={styles.text}>
        Something offensive, harmful or wrong? Tell us what it was. We don’t send your photo, only this report.
      </Text>
      <ChipRow>
        {REPORT_REASONS.map((r) => (
          <Chip key={r.id} label={r.label} selected={reason === r.id} onPress={() => setReason(r.id)} />
        ))}
      </ChipRow>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="What happened? (optional)"
        placeholderTextColor={Colors.muted}
        maxLength={500}
        multiline
        style={[styles.input, styles.note]}
        accessibilityLabel="What happened (optional)"
      />
      {message ? (
        <Text style={sent ? styles.text : styles.error} accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
      <Button label={busy ? 'Sending…' : 'Send report'} onPress={send} disabled={!reason || busy} />
      <Button label="Close" variant="ghost" onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  text: { ...Type.small, color: Colors.muted, lineHeight: 20 },
  error: { ...Type.small, color: Colors.danger },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.control,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
  },
  note: { minHeight: 84, paddingTop: Spacing.sm, textAlignVertical: 'top' },
});
