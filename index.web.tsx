// Web entry point: load Skia's CanvasKit runtime before rendering any route,
// so every screen can import @shopify/react-native-skia directly.
import '@expo/metro-runtime';
import { App } from 'expo-router/build/qualified-entry';
import { renderRootComponent } from 'expo-router/build/renderRootComponent';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

LoadSkiaWeb({ locateFile: () => '/canvaskit.wasm' }).then(() => {
  renderRootComponent(App);
});
