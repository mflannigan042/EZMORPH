import { GARLAND } from '../art/artIds.ts';
import { borderPad, photoRoom, photoSlack, shapeOf } from '../background/shape.ts';
import type { Crop } from './cropBox.ts';
import type { Doc } from './doc.ts';
import { croppedSize, fitLayout, type FitLayout } from './fit.ts';

type PlaceDoc = Pick<Doc, 'bgShape' | 'background' | 'rotation' | 'frame' | 'padding' | 'fit' | 'zoom' | 'panX' | 'panY' | 'slides'>;

/** Where the photo sits on a canvas `w` x `h` (all slides together). The preview's drag and the sliders both follow it. */
export function photoPlace(doc: PlaceDoc, photo: { w: number; h: number }, crop: Crop, w: number, h: number): FitLayout {
  const shape = shapeOf(doc.bgShape, doc.background);
  const size = croppedSize(photo.w, photo.h, doc.rotation, crop);
  const room = photoRoom(shape, w, h);
  const at = fitLayout({
    ow: size.w,
    oh: size.h,
    width: room.w,
    height: room.h,
    pad: doc.frame === GARLAND.id ? 0 : borderPad(shape, Math.min(w / doc.slides, h), doc.padding),
    fit: doc.fit,
    zoom: doc.zoom,
    panX: doc.panX,
    panY: doc.panY,
    slack: photoSlack(shape),
  });
  return { ...at, dx: room.x + at.dx, dy: room.y + at.dy };
}
