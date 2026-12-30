import { router } from 'expo-router';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { premiumMessage, type PremiumItem } from '@/features/editor/premium';
import { track } from '@/lib/analytics';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { Icon } from './Icon';
import { Button } from './ui';

const PromptContext = createContext<(item: PremiumItem) => void>(() => {});

/** Opens the "needs a paid plan" message. Only a press on something locked may call it: nothing interrupts editing. */
export const usePremiumPrompt = () => useContext(PromptContext);

/** Holds the message a Free account sees after pressing a locked tool, filter or border. Nothing is applied. */
export function PremiumPromptProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<PremiumItem | null>(null);
  const reduced = useReducedMotion();
  const ask = useCallback((next: PremiumItem) => {
    track('lock_press', { tool: next });
    setItem(next);
  }, []);
  const close = () => setItem(null);
  const { title, body } = premiumMessage(item ?? 'ai');
  return (
    <PromptContext.Provider value={ask}>
      {children}
      {item ? (
        <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
          <View style={styles.screen}>
            {/* Pressing outside closes it too. Not Now says the same to a screen reader. */}
            <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-hidden focusable={false} importantForAccessibility="no" />
            <View role="dialog" aria-modal aria-label={title} style={styles.card}>
              <Icon name="star" size={32} color={Colors.premium} />
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              <Text style={styles.body}>
                {body}
              </Text>
              <View style={styles.buttons}>
                <Button label="Not now" variant="ghost" onPress={close} style={styles.button} />
                <Button
                  label="See plans"
                  onPress={() => {
                    close();
                    router.push('/paywall');
                  }}
                  style={styles.button}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </PromptContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, backgroundColor: Colors.scrim },
  card: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
    borderRadius: Radius.sheet,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.panel,
  },
  title: { ...Type.title, color: Colors.cream, textAlign: 'center' },
  body: { ...Type.body, color: Colors.muted, textAlign: 'center', lineHeight: 25 },
  buttons: { flexDirection: 'row', gap: Spacing.sm, alignSelf: 'stretch', marginTop: Spacing.sm },
  button: { flex: 1, paddingHorizontal: Spacing.sm },
});
