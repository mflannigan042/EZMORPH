import { type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Screen, Wordmark } from '@/components/ui';
import { Colors, Spacing, Type } from '@/constants/theme';
import { reportError } from '@/lib/monitoring';

/**
 * Shown instead of a blank or frozen screen when a screen crashes while drawing (PRD: a failure
 * shows a plain error with Retry). Used as the root layout's `ErrorBoundary`.
 */
export function AppError({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, 'render');
  }, [error]);

  return (
    <Screen style={styles.wrap}>
      <Wordmark />
      <Text accessibilityRole="header" style={styles.title}>
        Something went wrong
      </Text>
      <Text style={styles.body}>
        EZMorph hit a problem and couldn’t show this screen. Your saved projects are still on this device. Try again, and if it keeps
        happening, email support.
      </Text>
      <Button label="Try again" onPress={() => void retry()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center', gap: Spacing.lg },
  title: { ...Type.title, color: Colors.cream },
  body: { ...Type.body, color: Colors.muted, lineHeight: 24 },
});
