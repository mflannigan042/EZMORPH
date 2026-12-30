import { Image } from 'expo-image';

import { Colors } from '@/constants/theme';

import { iconSvg, type IconName } from './iconArt';
import { steady } from './steady';

export type { IconName };

const cache = new Map<string, { uri: string }>();

/** EZMorph's own icon set (see iconArt.ts). Decorative: give the button around it a label. */
function IconFace({ name, size = 22, color = Colors.cream }: { name: IconName; size?: number; color?: string }) {
  // The green accent only on the ordinary text colors; on a filled button the icon stays one color.
  const accent = color === Colors.cream || color === Colors.muted ? Colors.glow : color;
  const key = `${name} ${color} ${accent}`;
  let source = cache.get(key);
  if (!source) {
    source = { uri: `data:image/svg+xml;base64,${btoa(iconSvg(name, color, accent))}` };
    cache.set(key, source);
  }
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" accessible={false} alt="" />;
}

export const Icon = steady(IconFace);
