/**
 * Draws Skia elements into an image, off the screen. Phones already share one graphics context, so this is Skia's own
 * function there; the web version (drawImage.web.ts) keeps one context too. Use this instead of Skia's `drawAsImage`.
 */
export { drawAsImage as drawImage } from '@shopify/react-native-skia';
