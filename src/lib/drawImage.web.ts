import { Skia, drawAsPicture, type SkImage, type SkPicture, type SkSize, type SkSurface } from '@shopify/react-native-skia';
import type { CanvasKit, GrDirectContext, Surface } from 'canvaskit-wasm';
import type { ReactElement } from 'react';

type Shared = { gl: WebGLRenderingContext | WebGL2RenderingContext; gr: GrDirectContext };

let shared: Shared | null = null;

/** The one off-screen graphics context, made on first use and again if the browser took it away. */
function context(ck: CanvasKit): Shared | null {
  if (shared && !shared.gl.isContextLost()) return shared;
  shared = null;
  if (typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(1, 1);
  const handle = ck.GetWebGLContext(canvas as unknown as HTMLCanvasElement);
  const gr = handle ? ck.MakeWebGLContext(handle) : null;
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
  if (!gr || !gl) return null;
  return (shared = { gl, gr });
}

/** Skia's wrapper around a raw surface. Its class isn't exported, so it is taken from a surface Skia made. */
let Wrapper: (new (ck: CanvasKit, surface: Surface) => SkSurface) | null = null;
function wrap(ck: CanvasKit, surface: Surface): SkSurface {
  if (!Wrapper) {
    const sample = Skia.Surface.Make(1, 1);
    if (!sample) throw new Error('Could not make a surface');
    Wrapper = sample.constructor as NonNullable<typeof Wrapper>;
    sample.dispose();
  }
  return new Wrapper(ck, surface);
}

function paint(surface: SkSurface, picture: SkPicture): SkImage {
  surface.getCanvas().drawPicture(picture);
  surface.flush();
  const shot = surface.makeImageSnapshot();
  const image = shot.makeNonTextureImage();
  shot.dispose();
  if (!image) throw new Error('Could not read the drawing');
  return image;
}

/**
 * Draws Skia elements into an image, off the screen. Skia's own `drawAsImage` opens a new WebGL context every time and
 * never closes it: each one compiles the filters and uploads the photo again, and past about 16 the browser starts
 * closing the ones on screen. This keeps one context for all of them.
 */
export async function drawImage(element: ReactElement, size: SkSize): Promise<SkImage | null> {
  const picture = await drawAsPicture(element);
  const ck = (globalThis as unknown as { CanvasKit: CanvasKit }).CanvasKit;
  const raw = ((c) => c && ck.MakeRenderTarget(c.gr, size.width, size.height))(context(ck));
  const surface = raw ? wrap(ck, raw) : Skia.Surface.Make(size.width, size.height);
  if (!surface) return null;
  try {
    return paint(surface, picture);
  } finally {
    // The surface holds graphics memory of the whole size; the raw one is freed, not just forgotten.
    if (raw) raw.delete();
    else surface.dispose();
  }
}
