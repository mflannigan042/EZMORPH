import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, Group, Image, ColorMatrix } from '@shopify/react-native-skia';
import { Colors, Spacing } from '@/constants/theme';
import { LOOKS, buildMatrix } from '@/features/editor/looks';
import { useEditor } from '@/features/editor/EditorContext';
import { HoverPressable } from '@/components/HoverPressable';

export function FilterCarousel() {
  const { doc, image, edit, setHoverLookId } = useEditor();

  if (!image) return null;

  return (
    <ScrollView horizontal contentContainerStyle={styles.carousel}>
      {LOOKS.map((look) => (
        <HoverPressable
          key={look.id}
          onPress={() => edit({ look: look.id }, 'look')}
          onPressIn={() => setHoverLookId(look.id)}
          onPressOut={() => setHoverLookId(null)}
          style={styles.item}
        >
          <Canvas style={styles.thumb}>
            <Group>
               {/* Simplified preview - just applying matrix to the image */}
               <Image image={image} x={0} y={0} width={image.width()} height={image.height()} fit="cover">
                 <ColorMatrix matrix={buildMatrix(look.id, doc.adj, 100)} />
               </Image>
            </Group>
          </Canvas>
          <Text style={styles.label}>{look.name}</Text>
        </HoverPressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  carousel: { padding: Spacing.md, gap: Spacing.sm },
  item: { alignItems: 'center', gap: Spacing.xs },
  thumb: { width: 80, height: 80, borderRadius: 8, overflow: 'hidden' },
  label: { color: Colors.cream, fontSize: 11 },
});
