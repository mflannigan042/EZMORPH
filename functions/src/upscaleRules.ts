/**
 * Rules for photo upscaling that need no Firebase or network, so they can be tested directly.
 * The upscaler is Google's Imagen upscale model on Vertex AI (a preview model, so its name is a
 * deploy-time setting in upscale.ts, not code).
 */

export const UPSCALE_FACTORS = ['x2', 'x3', 'x4'] as const;
export type UpscaleFactor = (typeof UPSCALE_FACTORS)[number];

const SCALE: Record<UpscaleFactor, number> = { x2: 2, x3: 3, x4: 4 };

/** Vertex AI refuses results above 17 megapixels. */
export const MAX_OUTPUT_PIXELS = 17_000_000;
export const UPSCALE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Base64 characters of the photo the app uploads (about 5 MB of image). */
export const MAX_UPSCALE_IMAGE_CHARS = 7_000_000;
/** JPEG quality of the picture Vertex AI sends back. */
export const OUTPUT_JPEG_QUALITY = 90;

/** The factors whose result stays within the output limit for a photo of this size. */
export function factorsFor(width: number, height: number): UpscaleFactor[] {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return [];
  return UPSCALE_FACTORS.filter((f) => width * height * SCALE[f] * SCALE[f] <= MAX_OUTPUT_PIXELS);
}

export type CleanUpscale = { image: string; mimeType: string; width: number; height: number; factor: UpscaleFactor };

/** Checks what the app sent and returns it, or the message to show the user. */
export function cleanUpscale(data: unknown): { ok: true; req: CleanUpscale } | { ok: false; message: string } {
  const { image, mimeType, width, height, factor } = (data ?? {}) as Record<string, unknown>;
  if (typeof image !== 'string' || !image || image.length > MAX_UPSCALE_IMAGE_CHARS)
    return { ok: false, message: 'The photo is missing or too large.' };
  if (!(UPSCALE_IMAGE_TYPES as readonly unknown[]).includes(mimeType)) return { ok: false, message: 'Use a JPG, PNG or WebP photo.' };
  if (!(UPSCALE_FACTORS as readonly unknown[]).includes(factor)) return { ok: false, message: 'Choose 2x, 3x or 4x.' };
  if (typeof width !== 'number' || typeof height !== 'number') return { ok: false, message: 'The photo size is missing.' };
  if (!factorsFor(width, height).includes(factor as UpscaleFactor)) {
    return { ok: false, message: 'That photo is too large to enlarge by that much. Choose a smaller amount.' };
  }
  return { ok: true, req: { image, mimeType: mimeType as string, width, height, factor: factor as UpscaleFactor } };
}

/** The Vertex AI `predict` request body for one upscale. */
export function buildUpscaleBody(image: string, factor: UpscaleFactor) {
  return {
    instances: [{ prompt: 'Upscale the image', image: { bytesBase64Encoded: image } }],
    parameters: {
      mode: 'upscale',
      upscaleConfig: { upscaleFactor: factor },
      outputOptions: { mimeType: 'image/jpeg', compressionQuality: OUTPUT_JPEG_QUALITY },
    },
  };
}

/** Pulls the picture out of a Vertex AI `predict` answer. */
export function imageFromUpscale(body: unknown): { mime: string; data: string } | null {
  const first = (body as { predictions?: unknown } | null)?.predictions;
  if (!Array.isArray(first)) return null;
  const p = first[0] as { bytesBase64Encoded?: unknown; mimeType?: unknown } | undefined;
  if (typeof p?.bytesBase64Encoded !== 'string' || !p.bytesBase64Encoded) return null;
  return { mime: typeof p.mimeType === 'string' ? p.mimeType : 'image/jpeg', data: p.bytesBase64Encoded };
}
