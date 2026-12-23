import { Platform, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Button } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';

/** The first thing on Home: where a photo comes in. The whole web page is the drop target; this card lights up. */
export function UploadCard({
  dragging,
  canCamera,
  busy,
  onChoose,
  onCamera,
}: {
  dragging: boolean;
  canCamera: boolean;
  busy: boolean;
  onChoose: () => void;
  onCamera: () => void;
}) {
  const web = Platform.OS === 'web';
  return (
    <View style={[styles.card, dragging && styles.cardDragging]}>
      <View style={styles.badge}>
        <Icon name="upload" size={28} color={Colors.cream} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {dragging ? 'Drop it to open' : web ? 'Drag a photo here' : 'Pick a photo to edit'}
      </Text>
      <Text style={styles.sub}>{web ? 'JPG, PNG, WebP or HEIC. You can also paste one.' : 'From your library or camera.'}</Text>
      <View style={styles.actions}>
        <PrimaryButton label="Choose photo" icon="images" onPress={onChoose} disabled={busy} style={styles.action} />
        {canCamera ? (
          <Button
            label="Take photo"
            variant="secondary"
            icon={<Icon name="camera" size={20} />}
            onPress={onCamera}
            disabled={busy}
            style={styles.action}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
    borderRadius: Radius.sheet,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.control,
    backgroundColor: Colors.panel,
  },
  cardDragging: { borderColor: Colors.glow, backgroundColor: Colors.raised },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.raised,
    marginBottom: Spacing.xs,
  },
  title: { ...Type.title, color: Colors.cream, textAlign: 'center' },
  sub: { ...Type.body, color: Colors.muted, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.md, marginTop: Spacing.md },
  action: { minWidth: 160 },
});
