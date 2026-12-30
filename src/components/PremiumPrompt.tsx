import { router } from 'expo-router';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { priceOf } from '@/constants/plans';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { PREMIUM_FEATURES } from '@/features/editor/tools';
import { track } from '@/lib/analytics';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { Icon } from './Icon';
import { Button } from './ui';

const PromptContext = createContext<(toolId: string) => void>(() => {});

/** Opens the "needs a paid plan" message. Only a press on a locked tool may call it: nothing interrupts editing. */
export const usePremiumPrompt = () => useContext(PromptContext);

/** Holds the message a Free account sees after pressing a locked tool. The tool itself stays shut. */
export function PremiumPromptProvider({ children }: { children: ReactNode }) {
  const [toolId, setToolId] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const ask = useCallback((id: string) => {
    track('lock_press', { tool: id });
    setToolId(id);
  }, []);
  const close = () => setToolId(null);
  const title = toolId === 'upscale' ? 'Upscale needs a paid plan' : 'AI edits need a paid plan';
  return (
    <PromptContext.Provider value={ask}>
      {children}
      {toolId ? (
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
                {PREMIUM_FEATURES} come with every paid plan, from {priceOf('pro')} a month. Everything else stays free.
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
