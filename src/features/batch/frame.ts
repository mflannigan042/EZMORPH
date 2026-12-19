import type { Background, FitMode } from '../editor/EditorCanvas.tsx';
import type { ExportFormat } from '../editor/exportFormat.ts';

/**
 * How each photo sits in its frame. Original size is the photo's own shape, so it fills the frame: no blurred
 * backdrop to draw, and a transparent PNG or WebP stays transparent (a JPG has no transparency, so white).
 */
export function frameFor(s: { presetId: string; fit: FitMode; background: Background; color: string; format: ExportFormat }): {
  fit: FitMode;
  background: Background;
  color: string;
} {
  if (s.presetId !== 'original') return { fit: s.fit, background: s.background, color: s.color };
  return { fit: 'cover', background: 'color', color: s.format === 'jpg' ? '#ffffff' : 'rgba(0,0,0,0)' };
}
