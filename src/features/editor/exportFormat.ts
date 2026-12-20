/** File formats the editor can export. `skia` is the name of Skia's `ImageFormat` member. */
export type ExportFormat = 'jpg' | 'webp' | 'png';

export const EXPORT_FORMATS: Record<
  ExportFormat,
  { label: string; ext: string; mime: string; uti: string; skia: 'JPEG' | 'WEBP' | 'PNG'; lossy: boolean }
> = {
  jpg: { label: 'JPG', ext: 'jpg', mime: 'image/jpeg', uti: 'public.jpeg', skia: 'JPEG', lossy: true },
  webp: { label: 'WebP', ext: 'webp', mime: 'image/webp', uti: 'org.webmproject.webp', skia: 'WEBP', lossy: true },
  // PNG keeps every pixel, so it has no quality setting and can't be squeezed under a size limit.
  png: { label: 'PNG', ext: 'png', mime: 'image/png', uti: 'public.png', skia: 'PNG', lossy: false },
};

export const FORMAT_ORDER: readonly ExportFormat[] = ['jpg', 'webp', 'png'];

export const DEFAULT_QUALITY = 92;
export const MIN_QUALITY = 40;

/** JPG has no transparency; PNG and WebP keep it. */
export const keepsTransparency = (format: ExportFormat): boolean => format !== 'jpg';

/**
 * True when the picture has a transparent background and the chosen format can't hold it. The export
 * then fills the background with white, because Skia would otherwise turn clear pixels black in a JPG.
 */
export const needsWhiteFill = (background: string, format: ExportFormat): boolean =>
  background === 'transparent' && !keepsTransparency(format);
