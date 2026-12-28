import { FilterMode, Image, MipmapMode, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { drawImage } from '@/lib/drawImage';

import { copySize } from './previewPhoto';

/**
 * A smaller copy of a large photo for drawing on screen, so sliders and filters keep up. The photo itself until the
 * copy is ready, or when it is small. Exports, AI edits and measurements always use the real photo.
 */
export function usePreviewCopy(image: SkImage | null): SkImage | null {
  const [copy, setCopy] = useState<{ of: SkImage; image: SkImage } | null>(null);
  useEffect(() => {
    const size = image && copySize(image.width(), image.height());
    if (!image || !size) return;
    let live = true;
    drawImage(
      <Image image={image} x={0} y={0} width={size.w} height={size.h} fit="fill" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.Linear }} />,
      { width: size.w, height: size.h },
    )
      .then((made) => live && made && setCopy({ of: image, image: made }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [image]);
  return image && copy?.of === image ? copy.image : image;
}
