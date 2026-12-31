import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppError } from '@/components/AppError';
import { ConsentPrompt } from '@/components/ConsentPrompt';
import { PremiumPromptProvider } from '@/components/PremiumPrompt';
import { OfflineBanner } from '@/components/OfflineBanner';
import { Colors } from '@/constants/theme';
import { ShareIntentRoot } from '@/features/import/ShareIntent';
import { markBusy } from '@/lib/busy';
import { isFirebaseEmailLink, publishPendingEmailLink } from '@/lib/auth/pendingEmailLink';
import { initMonitoring, reportError } from '@/lib/monitoring';
import { SessionProvider, useSession } from '@/lib/session';
import { useReducedMotion } from '@/lib/useReducedMotion';

// Start crash reporting before anything renders, so a startup failure is caught too.
initMonitoring();
SplashScreen.preventAutoHideAsync();

/** Shown by Expo Router when a screen crashes while drawing. Reports it and offers Try again. */
export const ErrorBoundary = AppError;

export const unstable_settings = { anchor: 'index' };

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.ink,
    card: Colors.panel,
    text: Colors.cream,
    border: Colors.line,
    primary: Colors.emberHot,
  },
};

/**
 * Route access follows the product rules: onboarding, then sign-in (with the 18+ and Terms box), then Home. An account
 * without that agreement gets /agree and nothing else until it is given.
 * Everyone signed in gets Home, the editor, Batch, Collage, Video and the plans screen; there is no guest mode on any
 * platform. What a plan changes is inside the screens (the AI tools need a paid plan), not which routes open.
 */
function AppStack() {
  const { ready, hasOnboarded, user, agreed } = useSession();
  const signedIn = user !== null;
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (!ready || signedIn || Platform.OS !== 'android') return;

    const handleUrl = (url: string | null | undefined) => {
      if (!url || !isFirebaseEmailLink(url)) return;
      publishPendingEmailLink(url);
      router.replace('/sign-in');
    };
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    Linking.getInitialURL().then(handleUrl).catch((error: unknown) => reportError(error, 'auth'));

    return () => subscription.remove();
  }, [ready, signedIn]);

  // Keep the splash screen up until we know whether someone is signed in.
  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.ink },
        // No sliding or fading between screens for people who asked for less motion.
        animation: reduceMotion ? 'none' : 'default',
      }}>
      <Stack.Screen name="index" />
      {/* Public pages: reachable signed in or out (app stores, Stripe and Google link to them). */}
      <Stack.Screen name="terms" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="support" />
      <Stack.Screen name="delete-account" />
      <Stack.Protected guard={!hasOnboarded && !signedIn}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      {/* Not gated on onboarding: an email sign-in link must open here on a fresh device. */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !agreed}>
        <Stack.Screen name="agree" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && agreed}>
        <Stack.Screen name="paywall" />
        <Stack.Screen name="home" />
        <Stack.Screen name="editor" />
        <Stack.Screen name="projects" />
        <Stack.Screen name="batch" />
        <Stack.Screen name="collage" />
        <Stack.Screen name="video" />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ShareIntentRoot>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.ink }} onTouchStart={markBusy}>
        <SafeAreaProvider>
          <ThemeProvider value={navTheme}>
            <SessionProvider>
              <StatusBar style="light" />
              <OfflineBanner />
              <PremiumPromptProvider>
                <AppStack />
              </PremiumPromptProvider>
              <ConsentPrompt />
            </SessionProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ShareIntentRoot>
  );
}
