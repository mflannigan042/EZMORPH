import type { Background, FitMode } from '../editor/EditorCanvas.tsx';
import { needsWhiteFill, type ExportFormat } from '../editor/exportFormat.ts';

/**
 * How each photo sits in its frame. Original size is the photo's own shape, so it fills the frame: no blurred
 * backdrop to draw, and a transparent PNG or WebP stays transparent (a JPG has no transparency, so white).
 * A chosen size keeps the user's fit and background, except that a transparent background in a JPG becomes white,
 * because Skia would otherwise turn the clear pixels black.
 */
export function frameFor(s: { presetId: string; fit: FitMode; background: Background; color: string; format: ExportFormat }): {
  fit: FitMode;
  background: Background;
  color: string;
} {
  if (s.presetId !== 'original') {
    if (needsWhiteFill(s.background, s.format)) return { fit: s.fit, background: 'color', color: '#ffffff' };
    return { fit: s.fit, background: s.background, color: s.color };
  }
  return { fit: 'cover', background: 'color', color: s.format === 'jpg' ? '#ffffff' : 'rgba(0,0,0,0)' };
}
