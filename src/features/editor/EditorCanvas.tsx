import {
  Circle,
  BlurMask,
  Canvas,
  ColorMatrix,
  DashPathEffect,
  Fill,
  FilterMode,
  Group,
  Image,
  ImageShader,
  MipmapMode,
  PaintStyle,
  Paragraph,
  Path,
  RadialGradient,
  Rect,
  RoundedRect,
  Shader,
  Shadow,
  Skia,
  StrokeJoin,
  TextAlign,
  Vertices,
  rect,
  rrect,
  vec,
  type SkImage,
  type SkParagraph,
  type SkPath,
  type SkRuntimeEffect,
  type SkTypefaceFontProvider,
  type Transforms3d,
} from '@shopify/react-native-skia';
import { PixelRatio } from 'react-native';
import { useMemo, type ReactNode } from 'react';

import { artImage } from '@/features/art/art';
import { artFrame, type Strip } from '@/features/art/artFrame';
import { ART_FRAMES } from '@/features/art/artFrames';
import { GARLAND, placeGarland } from '@/features/art/artIds';
import { trackFor } from '@/features/background/shapeTrack';
import { Backdrop, Painted } from '@/features/background/Backdrop';
import { backgroundImage } from '@/features/background/photo';
import { borderPad, photoRoom, photoSlack, shapeOf, type BgShapeId } from '@/features/background/shape';
import { blurOf, type BackdropSettings, type BackgroundKind } from '@/features/background/spec';
import { FALLBACK_FAMILIES, familyOf } from '@/features/editor/fonts';
import { parseColor } from '@/features/color/colorMath';
import { SHAPES, type Box, type EmojiLayer, type Layer, type ShapeId, type TextBorder, type TextLayer } from '@/features/editor/layers';
import { layoutWord, splitLetters } from '@/features/editor/wordShapes';
import { boxOf, type Crop } from '@/features/editor/cropBox';
import { croppedSize, fitLayout, type FitKind } from '@/features/editor/fit';
import { frameClip, frameShapes } from '@/features/editor/frames';
import { type Adjustments } from '@/features/editor/looks';
import { softScale } from '@/features/editor/quickSize';
import { useQuickPicture, type Job } from '@/features/editor/useQuickPicture';
import { effectSource, effectUniforms, type Effect } from '@/features/editor/effects';

/** `transparent` draws nothing behind the photo. JPG can't hold it, so a JPG export flattens it to white first. */
export type Background = BackgroundKind;
export type FitMode = FitKind;
export type Rotation = 0 | 90 | 180 | 270;

export type EditState = BackdropSettings & {
  fit: FitMode;
  zoom: number; // 0.5..2
  panX: number; // -1..1: where the photo sits across its overflow (0 = centred), see fit.ts
  panY: number;
  background: Background;
  color: string;
  /** White under a shaped background when the format can't be see-through. */
  matte?: string;
  padding: number; // border width, % of the shorter side (0..25)
  radius: number; // corner radius in px at 1080 wide (0..80)
  shadow: boolean;
  frame: string; // border style id from frames.ts, or 'none'
  frameColor: string;
  matrix: number[]; // color matrix from the look + adjustments
  effect: Effect | null; // a filter drawn by a shader, which then colors the photo instead of `matrix`
  vignette: number; // 0..100
  sharpen: number; // 0..100
  clarity: number; // -100..100: local contrast in the mid-tones (negative softens)
  grain: number; // 0..100: film grain
  layers: Layer[]; // text and stickers, bottom to top
  rotation: Rotation; // clockwise
  flipH: boolean;
  flipV: boolean;
  crop: Crop; // the shape (width / height) or box to crop to, or null for the whole photo
  cropX: number; // -100..100: where a crop with only a shape sits horizontally in the photo
  cropY: number; // -100..100: where the crop sits vertically
  slides: number; // 1 for a single photo; 2..10 splits the canvas into equal carousel slides
  adj: Adjustments;
};

type Oriented = {
  /** Size of the rotated, cropped photo, in source pixels. */
  w: number;
  h: number;
  /** Draws the source image so the oriented crop lands at (x, y), scaled by sx across and sy down. */
  transform: (x: number, y: number, sx: number, sy?: number) => Transforms3d;
};

/**
 * Works out the rotated, flipped and cropped view of the photo. Everything
 * after this (fit, zoom, border, blur) treats the result as the photo.
 */
function orient(iw: number, ih: number, st: EditState): Oriented {
  const turned = st.rotation === 90 || st.rotation === 270;
  const ow = turned ? ih : iw;
  const oh = turned ? iw : ih;

  const { w: cw, h: ch } = croppedSize(iw, ih, st.rotation, st.crop);
  const box = boxOf(ow, oh, st.crop, st.cropX, st.cropY);
  const cx = box.x * ow;
  const cy = box.y * oh;

  // Maps source pixels into the oriented frame: rotation first, then flips.
  const rotate: Transforms3d =
    st.rotation === 90
      ? [{ translateX: ih }, { rotate: Math.PI / 2 }]
      : st.rotation === 180
        ? [{ translateX: iw }, { translateY: ih }, { rotate: Math.PI }]
        : st.rotation === 270
          ? [{ translateY: iw }, { rotate: -Math.PI / 2 }]
          : [];
  const flip: Transforms3d = [
    ...(st.flipH ? [{ translateX: ow }, { scaleX: -1 }] : []),
    ...(st.flipV ? [{ translateY: oh }, { scaleY: -1 }] : []),
  ];

  return {
    w: cw,
    h: ch,
    transform: (x, y, sx, sy = sx) => [
      { translateX: x },
      { translateY: y },
      { scaleX: sx },
      { scaleY: sy },
      { translateX: -cx },
      { translateY: -cy },
      ...flip,
      ...rotate,
    ],
  };
}

/** The photo as the edit shows it (turned, flipped, cropped, filtered), for drawing a photo background. */
export function photoForBackdrop(image: SkImage, state: EditState) {
  const o = orient(image.width(), image.height(), state);
  return { image, w: o.w, h: o.h, transform: o.transform, matrix: state.matrix };
}

type SceneProps = {
  image: SkImage | null;
  width: number;
  height: number;
  state: EditState;
  /** Skia's font manager with the text, symbol and emoji fonts; null while they load. */
  fonts: SkTypefaceFontProvider | null;
  /**
   * On screen only: the photo's box with the filter on, already drawn (see useQuickPicture). Null while the first one is
   * being made: the filter's own colors stand in. Left out, the filter is drawn in place, as in every file.
   */
  filtered?: SkImage | null;
  /** On screen only: a blurred background, already drawn. */
  backdrop?: SkImage | null;
};

/** Where the photo goes: worked out from the same numbers for the picture on the screen, its filter and the export. */
function placePhoto(image: SkImage, width: number, height: number, state: EditState, short: number, shape: BgShapeId, pad: number) {
  const iw = image.width();
  const ih = image.height();
  const o = orient(iw, ih, state);
  // On a shaped background the photo fits nearly the whole shape, and the shape (less the border) trims it.
  const room = photoRoom(shape, width, height);
  const edge = trackFor(shape, width, height)?.line(pad);
  const trim = edge ? Skia.Path.MakeFromSVGString(edge) : null;
  const fitted = fitLayout({
    ow: o.w,
    oh: o.h,
    width: room.w,
    height: room.h,
    pad,
    fit: state.fit,
    zoom: state.zoom,
    panX: state.panX,
    panY: state.panY,
    slack: photoSlack(shape),
  });
  const { s, sx, sy, dw, dh } = fitted;
  const dx = room.x + fitted.dx;
  const dy = room.y + fitted.dy;
  // The visible photo box never spills into the border.
  const bx = Math.max(dx, room.x + pad);
  const by = Math.max(dy, room.y + pad);
  const bw = Math.min(dx + dw, room.x + room.w - pad) - bx;
  const bh = Math.min(dy + dh, room.y + room.h - pad) - by;
  const r = Math.min((state.radius * short) / 1080, bw / 2, bh / 2);

  const place = o.transform(dx, dy, sx, sy);
  const whole = { image, x: 0, y: 0, width: iw, height: ih, fit: 'fill', tx: 'clamp', ty: 'clamp', sampling: SMOOTH } as const;
  const detailed = state.sharpen > 0 || state.clarity !== 0;
  // Detail radii are set in output pixels, so preview and export are the same picture.
  const detailUniforms = { amount: state.sharpen / 50, r: short / 720 / s, clarity: state.clarity / 80, cr: short / 72 / s };
  return { o, trim, bx, by, bw, bh, r, place, whole, detailed, detailUniforms, iw, ih };
}

/**
 * The photo drawn by a filter's shader, which can bend and blur it, so it draws the photo itself. `whole` fills the
 * drawing with it instead of only the photo's box: the graphics chip prepares a shader once for each way it is drawn,
 * which can take a second, so everything for the screen (thumbnails too) is drawn that one way.
 */
function FilteredPhoto({ at, effect, whole: fill = false }: { at: ReturnType<typeof placePhoto>; effect: Effect; whole?: boolean }) {
  const { bx, by, bw, bh, place, whole, detailed, detailUniforms } = at;
  const shader = (
    <Shader source={effectShader(effect)} uniforms={effectUniforms(effect, { x: bx, y: by, w: bw, h: bh })}>
      {detailed ? (
        <Shader source={detailEffect()} uniforms={detailUniforms} transform={place}>
          <ImageShader {...whole} />
        </Shader>
      ) : (
        <ImageShader {...whole} transform={place} />
      )}
    </Shader>
  );
  return fill ? (
    <Fill>{shader}</Fill>
  ) : (
    <Rect x={bx} y={by} width={bw} height={bh}>
      {shader}
    </Rect>
  );
}

/** The sizes everything in a picture is measured from. */
function frameOf(width: number, height: number, state: EditState) {
  const slides = Math.max(1, Math.round(state.slides));
  const slideW = width / slides;
  const short = Math.min(slideW, height);
  const shape = shapeOf(state.bgShape, state.background);
  // Flowers lie on the photo and take no room from it.
  const pad = state.frame === GARLAND.id ? 0 : borderPad(shape, short, state.padding);
  return { slides, slideW, short, shape, pad };
}

/**
 * Everything drawn for one edit, at any size. Every measurement is relative
 * to the output size, so the on-screen preview and the full-resolution export
 * (`drawAsImage(<EditorScene … />)`) always match.
 *
 * For a carousel, `width` is the whole strip (all slides side by side).
 * Border, corners, text and stickers are sized from one slide, so every
 * slide looks like a single post.
 */
export function EditorScene({ image, width, height, state, fonts, filtered, backdrop }: SceneProps) {
  const { slides, slideW, short, shape, pad } = frameOf(width, height, state);
  let photo = null;
  let current = null;
  if (image) {
    const at = placePhoto(image, width, height, state, short, shape, pad);
    const { o, trim, bx, by, bw, bh, r, place, whole, detailed, detailUniforms, iw, ih } = at;

    photo = (
      <Group clip={trim ?? undefined}>
        {state.shadow && pad > 0 ? (
          <RoundedRect x={bx} y={by} width={bw} height={bh} r={r} color="black">
            <Shadow dx={0} dy={short * 0.012} blur={short * 0.035} color="rgba(0,0,0,0.5)" shadowOnly />
          </RoundedRect>
        ) : null}
        <Group clip={rrect(rect(bx, by, bw, bh), r, r)}>
          {state.effect && filtered ? (
            <Image image={filtered} x={bx} y={by} width={bw} height={bh} fit="fill" sampling={LINEAR} />
          ) : state.effect && filtered === undefined ? (
            <FilteredPhoto at={at} effect={state.effect} />
          ) : (
            <Group transform={place}>
              {detailed ? (
                <Rect x={0} y={0} width={iw} height={ih}>
                  <Shader source={detailEffect()} uniforms={detailUniforms}>
                    <ImageShader {...whole} />
                  </Shader>
                  <ColorMatrix matrix={state.matrix} />
                </Rect>
              ) : (
                <Image image={image} x={0} y={0} width={iw} height={ih} fit="fill">
                  <ColorMatrix matrix={state.matrix} />
                </Image>
              )}
            </Group>
          )}
          {state.vignette > 0 ? (
            <Rect x={bx} y={by} width={bw} height={bh}>
              <RadialGradient
                c={vec(bx + bw / 2, by + bh / 2)}
                r={Math.hypot(bw, bh) / 2}
                colors={['rgba(0,0,0,0)', `rgba(0,0,0,${(state.vignette / 100) * 0.8})`]}
                positions={[0.35, 1]}
              />
            </Rect>
          ) : null}
          {state.grain > 0 ? (
            <Rect x={bx} y={by} width={bw} height={bh}>
              <Shader source={grainEffect()} uniforms={{ amount: state.grain / 100, cell: Math.max(short / 600, 0.5) }} />
            </Rect>
          ) : null}
        </Group>
      </Group>
    );

    // The same oriented crop, for a photo background.
    current = { image, w: o.w, h: o.h, transform: o.transform, matrix: state.matrix };
  }

  return (
    <Group>
      {state.matte ? <Rect x={0} y={0} width={width} height={height} color={state.matte} /> : null}
      <Backdrop
        kind={state.background}
        color={state.color}
        current={current}
        width={width}
        height={height}
        span={Math.max(slideW, height)}
        gradientFrom={state.gradientFrom}
        gradientTo={state.gradientTo}
        gradientIntensity={state.gradientIntensity}
        bgBlur={state.bgBlur}
        bgPhoto={state.bgPhoto}
        artTick={state.artTick}
        bgZoom={state.bgZoom}
        bgShape={state.bgShape}
        ready={backdrop}
      />
      <Layers layers={state.layers.filter((l) => l.behind)} fonts={fonts} width={width} height={height} slideW={slideW} />
      {photo}
      <Layers layers={state.layers.filter((l) => !l.behind)} fonts={fonts} width={width} height={height} slideW={slideW} />
      {state.frame === GARLAND.id ? <Garland percent={state.padding} width={width} height={height} slides={slides} shape={shape} tick={state.artTick} /> : null}
      {ART_FRAMES.some((s) => s.id === state.frame) ? <PictureBorder id={state.frame} width={width} height={height} pad={pad} shape={shape} tick={state.artTick} /> : null}
      <FrameArt style={state.frame} color={state.frameColor} width={width} height={height} pad={pad} shape={shape} />
    </Group>
  );
}

/** The flower border: a picture against the left side of every slide, trimmed by the background's shape. */
function Garland({ percent, width, height, slides, shape }: { percent: number; width: number; height: number; slides: number; shape: BgShapeId; tick?: number }) {
  'use no memo'; // the picture is read from a store that fills later; `tick` says when
  const image = artImage('garland');
  // A shaped background is one shape across all slides.
  const count = shape === 'full' ? slides : 1;
  const at = placeGarland(shape, width / count, height, percent);
  if (!image || !at) return null;
  const edge = trackFor(shape, width, height)?.line(0);
  const trim = edge ? Skia.Path.MakeFromSVGString(edge) : null;
  return (
    <Group clip={trim ?? undefined}>
      {Array.from({ length: count }, (_, i) => (
        <Group key={i} clip={count > 1 ? rect((i * width) / count, 0, width / count, height) : undefined}>
          <Group origin={vec(at.x, at.y + at.h / 2)} transform={[{ rotate: (at.lean * Math.PI) / 180 }]}>
            <Image image={image} x={at.x + (i * width) / count} y={at.y} width={at.w} height={at.h} fit="fill" sampling={SMOOTH} />
          </Group>
        </Group>
      ))}
    </Group>
  );
}

/** A border made of our own pictures, laid along the canvas or a background shape (see artFrame.ts). */
function PictureBorder({ id, width, height, pad, shape }: { id: string; width: number; height: number; pad: number; shape: BgShapeId; tick?: number }) {
  'use no memo'; // the pictures are read from a store that fills later; `tick` says when
  const frame = artFrame(id, width, height, pad, shape);
  if (!frame) return null;
  const band = Skia.Path.MakeFromSVGString(frame.band);
  const outline = frame.outline ? Skia.Path.MakeFromSVGString(frame.outline) : null;
  if (!band) return null;
  const [bands, loose] = [frame.strips.filter((s) => s.solid), frame.strips.filter((s) => !s.solid)];
  const strip = (s: Strip, i: number) => {
    const image = artImage(s.art);
    if (!image) return null;
    const [kx, ky] = [image.width(), image.height()];
    return (
      <Vertices key={i} mode="triangles" vertices={s.points} textures={s.across.map((t) => vec(t.x * kx, t.y * ky))} indices={s.indices} opacity={s.light}>
        <ImageShader image={image} tx={s.mirror ? 'mirror' : 'repeat'} ty={s.solid ? 'clamp' : 'decal'} sampling={SMOOTH} />
      </Vertices>
    );
  };
  const surface = frame.surface && artImage(frame.surface.art);
  return (
    <Group clip={outline ?? undefined}>
      {frame.base ? <Path path={band} color={frame.base} /> : null}
      {frame.surface && surface ? (
        <Path path={band}>
          <ImageShader image={surface} tx="repeat" ty="repeat" sampling={SMOOTH} transform={[{ scale: frame.surface.size / surface.width() }]} />
        </Path>
      ) : null}
      {bands.length ? <Group clip={band}>{bands.map(strip)}</Group> : null}
      {loose.map(strip)}
      {frame.rim ? <Path path={frame.rim.d} color={frame.rim.color} style="stroke" strokeWidth={frame.rim.width} strokeJoin="round" /> : null}
      {frame.joints ? <Path path={frame.joints} color={WOOD_GAP} style="stroke" strokeWidth={pad * 0.022} /> : null}
      {frame.nails.map((n, i) => (
        <Group key={i}>
          <Circle cx={n.x} cy={n.y} r={pad * 0.052} color={WOOD_NAIL} />
          <Circle cx={n.x - pad * 0.016} cy={n.y - pad * 0.018} r={pad * 0.014} color={WOOD_SHINE} />
        </Group>
      ))}
      {frame.stamps.map((s, i) => {
        const image = artImage(s.art);
        return image ? (
          <Group key={i} transform={[{ translateX: s.x }, { translateY: s.y }, { rotate: (s.turn * Math.PI) / 180 }]}>
            <Image image={image} x={-s.w / 2} y={-s.h / 2} width={s.w} height={s.h} fit="fill" sampling={SMOOTH} />
          </Group>
        ) : null;
      })}
    </Group>
  );
}

/** The chosen border style, drawn over the border band (see frames.ts). Along a background shape, nothing goes outside it. */
function FrameArt(props: { style: string; color: string; width: number; height: number; pad: number; shape: BgShapeId }) {
  const shapes = frameShapes(props.style, props.width, props.height, props.pad, props.shape);
  if (!shapes.length) return null;
  const inside = frameClip(props.style, props.width, props.height, props.pad, props.shape);
  const clip = inside ? Skia.Path.MakeFromSVGString(inside) : null;
  return (
    <Group clip={clip ?? undefined}>
      {shapes.map((s, i) => {
        const path = Skia.Path.MakeFromSVGString(s.d);
        if (!path) return null;
        return (
          <Path
            key={i}
            path={path}
            color={s.color ?? props.color}
            style={s.mode}
            strokeWidth={s.width ?? 0}
            strokeJoin="round"
            strokeCap="round"
            opacity={s.alpha ?? 1}>
            {s.dash ? <DashPathEffect intervals={s.dash} /> : null}
          </Path>
        );
      })}
    </Group>
  );
}

/** The gap between boards, and the nails. Part of the picture, so not theme colors. */
const WOOD_GAP = 'rgba(12,5,3,0.85)';
const WOOD_NAIL = '#130B09';
const WOOD_SHINE = 'rgba(255,225,200,0.45)';

const LINEAR = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };

/**
 * Sharpen (a tight unsharp mask) and Clarity (the same idea over a wider ring, weighted toward the
 * mid-tones so highlights and shadows don't clip). A negative clarity softens.
 */
const DETAIL_SKSL = `
uniform shader image;
uniform float amount;
uniform float r;
uniform float clarity;
uniform float cr;
half4 main(float2 p) {
  half4 c = image.eval(p);
  half3 rgb = c.rgb;
  if (amount > 0.0) {
    half4 n = image.eval(p + float2(r, 0)) + image.eval(p - float2(r, 0))
            + image.eval(p + float2(0, r)) + image.eval(p - float2(0, r));
    rgb = rgb + half(amount) * (c.rgb - n.rgb * 0.25);
  }
  if (clarity != 0.0) {
    float d = cr * 0.7071;
    half3 b = (image.eval(p + float2(cr, 0)).rgb + image.eval(p - float2(cr, 0)).rgb
             + image.eval(p + float2(0, cr)).rgb + image.eval(p - float2(0, cr)).rgb
             + image.eval(p + float2(d, d)).rgb + image.eval(p + float2(-d, d)).rgb
             + image.eval(p + float2(d, -d)).rgb + image.eval(p + float2(-d, -d)).rgb) * 0.125;
    half lum = dot(c.rgb, half3(0.2126, 0.7152, 0.0722));
    half mid = 1.0 - abs(2.0 * lum - 1.0);
    rgb = rgb + half(clarity) * mid * (c.rgb - b);
  }
  return half4(clamp(rgb, 0, c.a), c.a);
}`;

/** Film grain: light and dark specks of one cell each, as an overlay with its own alpha (premultiplied). */
const GRAIN_SKSL = `
uniform float amount;
uniform float cell;
half4 main(float2 p) {
  float2 q = floor(p / cell);
  float n = fract(sin(dot(q, float2(12.9898, 78.233))) * 43758.5453);
  float v = n - 0.5;
  half a = half(abs(v) * 2.0 * amount * 0.5);
  half g = v > 0.0 ? 1.0 : 0.0;
  return half4(g * a, g * a, g * a, a);
}`;

let detail: SkRuntimeEffect | null = null;
let grain: SkRuntimeEffect | null = null;
const shaders = new Map<string, SkRuntimeEffect>();
/** Built on first use: on web, CanvasKit is not loaded when this module is imported. */
function detailEffect(): SkRuntimeEffect {
  detail ??= Skia.RuntimeEffect.Make(DETAIL_SKSL);
  if (!detail) throw new Error('Detail shader failed to compile');
  return detail;
}
function grainEffect(): SkRuntimeEffect {
  grain ??= Skia.RuntimeEffect.Make(GRAIN_SKSL);
  if (!grain) throw new Error('Grain shader failed to compile');
  return grain;
}

function effectShader(effect: Effect): SkRuntimeEffect {
  const source = effectSource(effect);
  let made = shaders.get(source) ?? null;
  if (!made) {
    made = Skia.RuntimeEffect.Make(source);
    if (!made) throw new Error('Filter shader failed to compile');
    shaders.set(source, made);
  }
  return made;
}

/** A small square photo with a filter: one thumbnail. Drawn the way the screen's filter is, so its shader is then ready. */
export function EffectThumb({ image, effect, size }: { image: SkImage; effect: Effect; size: number }) {
  return (
    <Fill>
      <Shader source={effectShader(effect)} uniforms={effectUniforms(effect, { x: 0, y: 0, w: size, h: size })}>
        <ImageShader image={image} x={0} y={0} width={size} height={size} fit="fill" tx="clamp" ty="clamp" sampling={SMOOTH} />
      </Shader>
    </Fill>
  );
}

/** A layer laid out at one output size: where it sits and how big its box is. */
type Placed = { layer: Layer; box: Box; draw: () => ReactNode };

const ALIGN = { left: TextAlign.Left, center: TextAlign.Center, right: TextAlign.Right } as const;

function buildParagraph(t: TextLayer, fonts: SkTypefaceFontProvider, size: number, maxW: number, stroke: boolean, shadow: boolean) {
  const builder = Skia.ParagraphBuilder.Make({ textAlign: ALIGN[t.align] }, fonts);
  const style = {
    fontFamilies: [familyOf(t.fontId), ...FALLBACK_FAMILIES],
    fontSize: size,
    color: Skia.Color(t.color),
    ...(shadow
      ? { shadows: [{ color: Skia.Color('rgba(0,0,0,0.6)'), offset: { x: 0, y: size * 0.05 }, blurRadius: size * 0.12 }] }
      : {}),
  };
  if (stroke) {
    const paint = Skia.Paint();
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(size * 0.09);
    paint.setStrokeJoin(StrokeJoin.Round);
    paint.setColor(Skia.Color(isLight(t.color) ? 'rgba(12,19,24,0.9)' : 'rgba(255,255,255,0.95)'));
    builder.pushStyle(style, paint);
  } else {
    builder.pushStyle(style);
  }
  const p = builder.addText(t.text).pop().build();
  p.layout(maxW);
  return p;
}

const pathCache = new Map<ShapeId, SkPath | null>();
function shapePath(id: ShapeId): SkPath | null {
  if (!pathCache.has(id)) {
    const def = SHAPES.find((d) => d.id === id);
    pathCache.set(id, def ? Skia.Path.MakeFromSVGString(def.path) : null);
  }
  return pathCache.get(id) ?? null;
}

function rotateAbout(cx: number, cy: number, degrees: number): Transforms3d {
  return [{ translateX: cx }, { translateY: cy }, { rotate: (degrees * Math.PI) / 180 }];
}

/**
 * Lays out every layer for an output of `width` × `height` (one slide is
 * `slideW` wide). The preview uses the boxes for dragging; drawing uses both.
 */
export function placeLayers(
  layers: Layer[],
  fonts: SkTypefaceFontProvider | null,
  width: number,
  height: number,
  slideW: number,
): Placed[] {
  const short = Math.min(slideW, height);
  const placed: Placed[] = [];
  for (const layer of layers) {
    const cx = layer.x * width;
    const cy = layer.y * height;
    const size = (short * layer.size) / 100;

    if (layer.kind === 'shape') {
      const path = shapePath(layer.shape);
      const def = SHAPES.find((d) => d.id === layer.shape);
      if (!path || !def) continue;
      const stroke = 'stroke' in def && def.stroke;
      placed.push({
        layer,
        box: { cx, cy, w: size, h: size, rotation: layer.rotation },
        draw: () => (
          <Group key={layer.id} transform={[...rotateAbout(cx, cy, layer.rotation), { scale: size / 100 }, { translateX: -50 }, { translateY: -50 }]}>
            <Path
              path={path}
              color={layer.color}
              style={stroke ? 'stroke' : 'fill'}
              strokeWidth={7}
              strokeJoin="round"
              strokeCap="round"
            />
          </Group>
        ),
      });
      continue;
    }

    if (!fonts) continue;
    if (layer.kind === 'emoji') {
      const p = emojiParagraph(layer, fonts, size);
      const w = p.getLongestLine();
      const h = p.getHeight();
      placed.push({
        layer,
        box: { cx, cy, w, h, rotation: layer.rotation },
        draw: () => (
          <Group key={layer.id} transform={rotateAbout(cx, cy, layer.rotation)}>
            <Paragraph paragraph={p} x={-w / 2} y={-h / 2} width={w + 1} />
          </Group>
        ),
      });
      continue;
    }

    if (!layer.text.trim()) continue;
    const word = placeWord(layer, fonts, size, slideW * 0.9);
    // A long word in a shape (a tall vertical one, say) is shrunk to stay on the picture.
    const fit = layer.wordShape && layer.wordShape !== 'straight' ? Math.min(1, (slideW * 0.95) / word.w, (height * 0.95) / word.h) : 1;
    const border = layer.border ?? 'none';
    const framed = layer.shape !== 'none' || border !== 'none';
    const bw = word.w * fit + (framed ? size * 0.8 * fit : 0);
    const bh = word.h * fit + (framed ? size * 0.44 * fit : 0);
    const r = layer.shape === 'pill' ? Math.min(bw, bh) / 2 : layer.shape === 'rounded' ? size * 0.35 : size * 0.08;
    placed.push({
      layer,
      box: { cx, cy, w: bw, h: bh, rotation: layer.rotation },
      draw: () => (
        <Group key={layer.id} transform={rotateAbout(cx, cy, layer.rotation)}>
          {layer.shape !== 'none' ? (
            <RoundedRect x={-bw / 2} y={-bh / 2} width={bw} height={bh} r={r} color={layer.shapeColor} />
          ) : null}
          {border !== 'none' ? <TextFrame layer={layer} border={border} w={bw} h={bh} r={r} size={size} /> : null}
          <Group transform={[{ scale: fit }]}>{word.draw()}</Group>
        </Group>
      ),
    });
  }
  return placed;
}

/** The letters of one text layer, centred on (0, 0): an ordinary paragraph, or letter by letter in a word shape. */
function placeWord(layer: TextLayer, fonts: SkTypefaceFontProvider, size: number, maxW: number) {
  const shadow = layer.shadow && !layer.outline;
  const pair = (t: TextLayer, width: number) => ({
    fill: buildParagraph(t, fonts, size, width, false, shadow),
    outline: layer.outline ? buildParagraph(t, fonts, size, width, true, layer.shadow) : null,
  });
  const shape = layer.wordShape ?? 'straight';

  if (shape === 'straight') {
    const { fill, outline } = pair(layer, maxW);
    const w = Math.ceil(fill.getLongestLine()) + 1;
    const h = fill.getHeight();
    return {
      w,
      h,
      draw: () => (
        <Group>
          {outline ? <Paragraph paragraph={outline} x={-w / 2} y={-h / 2} width={w} /> : null}
          <Paragraph paragraph={fill} x={-w / 2} y={-h / 2} width={w} />
        </Group>
      ),
    };
  }

  const letters = splitLetters(layer.text);
  const made = new Map<string, ReturnType<typeof pair> & { w: number }>();
  let height = size * 1.2;
  for (const char of letters) {
    if (char === ' ' || made.has(char)) continue;
    const p = pair({ ...layer, text: char, align: 'left' }, size * 4);
    height = p.fill.getHeight();
    made.set(char, { ...p, w: p.fill.getLongestLine() });
  }
  const widths = letters.map((char) => made.get(char)?.w ?? size * 0.3);
  const { glyphs, w, h } = layoutWord(shape, letters, widths, height);
  return {
    w,
    h,
    draw: () => (
      <Group>
        {glyphs.map((g, i) => {
          const p = made.get(g.char);
          if (!p) return null;
          return (
            <Group key={i} transform={rotateAbout(g.x, g.y, g.rotation)}>
              {p.outline ? <Paragraph paragraph={p.outline} x={-p.w / 2} y={-height / 2} width={p.w + 1} /> : null}
              <Paragraph paragraph={p.fill} x={-p.w / 2} y={-height / 2} width={p.w + 1} />
            </Group>
          );
        })}
      </Group>
    ),
  };
}

/** The chosen border around a text block. */
function TextFrame({ layer, border, w, h, r, size }: { layer: TextLayer; border: TextBorder; w: number; h: number; r: number; size: number }) {
  const line = (size * (layer.borderWidth ?? 4)) / 50;
  const color = layer.borderColor ?? '#FFFFFF';
  const box = { x: -w / 2, y: -h / 2, width: w, height: h, r, color, style: 'stroke' as const, strokeWidth: line };
  if (border === 'corners') {
    const len = Math.min(w, h) * 0.3;
    const x = w / 2;
    const y = h / 2;
    const path = Skia.Path.MakeFromSVGString(
      [
        `M${-x} ${-y + len}V${-y}H${-x + len}`,
        `M${x - len} ${-y}H${x}V${-y + len}`,
        `M${x} ${y - len}V${y}H${x - len}`,
        `M${-x + len} ${y}H${-x}V${y - len}`,
      ].join(''),
    );
    return path ? <Path path={path} color={color} style="stroke" strokeWidth={line * 1.5} strokeCap="round" strokeJoin="round" /> : null;
  }
  if (border === 'double') {
    const inset = line * 1.8;
    return (
      <Group>
        <RoundedRect {...box} strokeWidth={line * 0.7} />
        <RoundedRect
          {...box}
          x={-w / 2 + inset}
          y={-h / 2 + inset}
          width={Math.max(0, w - 2 * inset)}
          height={Math.max(0, h - 2 * inset)}
          r={Math.max(0, r - inset)}
          strokeWidth={line * 0.7}
        />
      </Group>
    );
  }
  if (border === 'glow') {
    return (
      <RoundedRect {...box}>
        <BlurMask blur={line * 1.5} style="solid" />
      </RoundedRect>
    );
  }
  return (
    <RoundedRect {...box} strokeCap={border === 'dotted' ? 'round' : 'butt'}>
      {border === 'dashed' ? <DashPathEffect intervals={[line * 3, line * 2]} /> : null}
      {border === 'dotted' ? <DashPathEffect intervals={[0.01, line * 2.2]} /> : null}
    </RoundedRect>
  );
}

function emojiParagraph(layer: EmojiLayer, fonts: SkTypefaceFontProvider, size: number): SkParagraph {
  const p = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, fonts)
    .pushStyle({ fontFamilies: FALLBACK_FAMILIES, fontSize: size, color: Skia.Color('black') })
    .addText(layer.emoji)
    .pop()
    .build();
  p.layout(size * 4);
  return p;
}

function Layers({ layers, fonts, width, height, slideW }: { layers: Layer[]; fonts: SkTypefaceFontProvider | null; width: number; height: number; slideW: number }) {
  return <Group>{placeLayers(layers, fonts, width, height, slideW).map((p) => p.draw())}</Group>;
}

function isLight(color: string): boolean {
  const { r, g, b } = parseColor(color);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/**
 * One carousel slide for export: the whole strip (`width` = all slides),
 * shifted so slide `index` lands at the origin. Draw it at one slide's size.
 */
export function SlideScene({ index, ...props }: SceneProps & { index: number }) {
  const slideW = props.width / Math.max(1, Math.round(props.state.slides));
  return (
    <Group transform={[{ translateX: -index * slideW }]}>
      <EditorScene {...props} />
    </Group>
  );
}

/** Grey squares on white, so a transparent background is visible in the preview. Never part of an export. */
export function Checkerboard({ width, height }: { width: number; height: number }) {
  const dark = useMemo(() => {
    const cell = 10;
    let d = '';
    for (let row = 0; row * cell < height; row++) {
      for (let col = row % 2; col * cell < width; col += 2) d += `M${col * cell} ${row * cell}h${cell}v${cell}h${-cell}Z`;
    }
    return Skia.Path.MakeFromSVGString(d || 'M0 0');
  }, [width, height]);
  return (
    <Group>
      <Rect x={0} y={0} width={width} height={height} color="#FFFFFF" />
      {dark ? <Path path={dark} color="#D4D8DB" /> : null}
    </Group>
  );
}

/** Many phones can't draw a picture longer than this. Only a long carousel comes near it. */
const MOST_PX = 4096;

/** How to draw the photo's box with its filter on, apart from the rest, or null when there is no filter. */
export function filterJob({ image, width, height, state }: Pick<SceneProps, 'image' | 'width' | 'height' | 'state'>, density: number): Job | null {
  const { effect } = state;
  if (!effect || !image || width <= 0 || height <= 0) return null;
  const { short, shape, pad } = frameOf(width, height, state);
  const at = placePhoto(image, width, height, state, short, shape, pad);
  const { bx, by, bw, bh, place, detailed, detailUniforms } = at;
  if (bw < 1 || bh < 1) return null;
  const dense = Math.min(density, MOST_PX / Math.max(bw, bh));
  const [fullW, fullH] = [Math.ceil(bw * dense), Math.ceil(bh * dense)];
  return {
    key: JSON.stringify([effect, bx, by, bw, bh, place, detailed && detailUniforms]),
    of: image,
    width: fullW,
    height: fullH,
    draw: (scale) => (
      <Group transform={[{ scaleX: Math.max(1, Math.round(fullW * scale)) / bw }, { scaleY: Math.max(1, Math.round(fullH * scale)) / bh }, { translateX: -bx }, { translateY: -by }]}>
        <FilteredPhoto at={at} effect={effect} whole />
      </Group>
    ),
  };
}

/** The filtered photo for the screen, or undefined when there is no filter or it has to be drawn in place. */
function useFiltered(scene: SceneProps): SkImage | null | undefined {
  const job = filterJob(scene, PixelRatio.get());
  const { image: made, failed } = useQuickPicture(job);
  return !job || failed ? undefined : made;
}

/** The background for the screen when it is blurred, so it isn't blurred again for every change to something else. */
function useBackdrop({ image, width, height, state }: SceneProps): SkImage | null {
  'use no memo'; // an imported background is read from a store that fills later
  const { slideW } = frameOf(width, height, state);
  const kind = state.background;
  const custom = state.bgPhoto ? backgroundImage(state.bgPhoto) : null;
  const of = custom ?? image;
  const span = Math.max(slideW, height);
  const blur = blurOf(kind, state.bgBlur);
  let job: Job | null = null;
  // One of our own backgrounds that is still loading is a plain fill, which needs no picture.
  if (image && of && blur > 0 && width > 0 && height > 0 && (custom || !state.bgPhoto)) {
    const current = photoForBackdrop(image, state);
    const { color, gradientFrom, gradientTo, gradientIntensity, bgBlur, bgPhoto, bgZoom, artTick } = state;
    const dense = PixelRatio.get();
    const scale = Math.min(softScale((span / 30) * (blur / 100) * dense), MOST_PX / (Math.max(width, height) * dense));
    const [w, h] = [Math.max(1, Math.round(Math.ceil(width * dense) * scale)), Math.max(1, Math.round(Math.ceil(height * dense) * scale))];
    job = {
      key: JSON.stringify([kind, color, gradientFrom, gradientTo, gradientIntensity, bgBlur, bgZoom, width, height, current.matrix, custom ? 0 : current.transform(0, 0, 1)]),
      of,
      width: Math.ceil(width * dense),
      height: Math.ceil(height * dense),
      fixed: scale,
      draw: () => (
        <Group transform={[{ scaleX: w / width }, { scaleY: h / height }]}>
          <Painted {...{ kind, color, current, width, height, span, gradientFrom, gradientTo, gradientIntensity, bgBlur, bgPhoto, bgZoom, artTick }} />
        </Group>
      ),
    };
  }
  const { image: made, failed } = useQuickPicture(job);
  return job && !failed ? made : null;
}

/** The live preview: the scene inside an on-screen canvas, plus a dashed outline around the selected layer. */
export function EditorCanvas(props: SceneProps & { selected: Box | null; /** The part of a long carousel that is in sight; everything when left out. */ view?: { x: number; width: number } }) {
  const { selected, view, ...scene } = props;
  const filtered = useFiltered(scene);
  const backdrop = useBackdrop(scene);
  if (scene.width <= 0 || scene.height <= 0) return null;
  const pad = 6;
  return (
    <Canvas style={{ width: view?.width ?? scene.width, height: scene.height }}>
      <Group transform={[{ translateX: -(view?.x ?? 0) }]} clip={view ? rect(0, 0, scene.width, scene.height) : undefined}>
      {scene.state.background === 'transparent' ? <Checkerboard width={scene.width} height={scene.height} /> : null}
      <EditorScene {...scene} filtered={filtered} backdrop={backdrop} />
      {selected ? (
        <Group transform={rotateAbout(selected.cx, selected.cy, selected.rotation)}>
          <Rect x={-selected.w / 2 - pad} y={-selected.h / 2 - pad} width={selected.w + 2 * pad} height={selected.h + 2 * pad} color="rgba(255,255,255,0.9)" style="stroke" strokeWidth={1.5}>
            <DashPathEffect intervals={[6, 4]} />
          </Rect>
        </Group>
      ) : null}
      </Group>
    </Canvas>
  );
}
