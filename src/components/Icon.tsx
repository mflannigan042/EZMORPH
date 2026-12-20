import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { Colors } from '@/constants/theme';

type Glyph = ComponentProps<typeof Ionicons>['name'];

const GLYPHS = {
  home: 'home-outline',
  images: 'images-outline',
  resize: 'resize-outline',
  crop: 'crop-outline',
  compress: 'contract-outline',
  upscale: 'expand-outline',
  sparkles: 'sparkles-outline',
  border: 'square-outline',
  filter: 'color-filter-outline',
  text: 'text-outline',
  sticker: 'happy-outline',
  batch: 'layers-outline',
  collage: 'grid-outline',
  video: 'videocam-outline',
  settings: 'settings-outline',
  undo: 'arrow-undo-outline',
  redo: 'arrow-redo-outline',
  back: 'chevron-back',
  close: 'close',
  download: 'download-outline',
  copy: 'copy-outline',
  camera: 'camera-outline',
  upload: 'cloud-upload-outline',
  check: 'checkmark',
  trash: 'trash-outline',
} as const satisfies Record<string, Glyph>;

export type IconName = keyof typeof GLYPHS;

/** One outline icon set for the whole app. Decorative: give the button around it a label. */
export function Icon({ name, size = 22, color = Colors.cream }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={GLYPHS[name]} size={size} color={color} accessible={false} />;
}
