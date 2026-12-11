import {
  Blur,
  Canvas,
  ColorMatrix,
  Fill,
  Group,
  Image,
  LinearGradient,
  Rect,
  RoundedRect,
  Shadow,
  Skia,
  Text,
  rect,
  rrect,
  vec,
  type SkImage,
  type SkTypeface,
  type Transforms3d,
} from '@shopify/react-native-skia';

import { BRAND_GRADIENT } from '@/constants/presets';
import { concat } from '@/features/editor/looks';

export type Background = 'blur' | 'color' | 'gradient';
export type FitMode = 'contain' | 'cover';
export type CaptionPosition = 'top' | 'middle' | 'bottom';
export type Rotation = 0 | 90 | 180 | 270;

export type Caption = {
  text: string;
  fontId: string;
  size: number; // % of the shorter side (3..16)
  color: string;
  outline: boolean;
  shadow: boolean;
  position: CaptionPosition;
};

export type EditState = {
  fit: FitMode;
  zoom: number; // 0.5..2
  background: Background;
  color: string;
  padding: number; // border width, % of the shorter side (0..25)
  radius: number; // corner radius in px at 1080 wide (0..80)
  shadow: boolean;
  matrix: number[]; // color matrix from the look + adjustments
  caption: Caption;
  rotation: Rotation; // clockwise
  flipH: boolean;
  flipV: boolean;
  crop: number | null; // width / height of the crop, or null for the whole photo
  cropX: number; // -100..100: where the crop sits horizontally in the photo
  cropY: number; // -100..100: where the crop sits vertically
  slides: number; // 1 for a single photo; 2..10 splits the canvas into equal carousel slides
};

type Oriented = {
  /** Size of the rotated, cropped photo, in source pixels. */
  w: number;
  h: number;
  /** Draws the source image so the oriented crop lands at (x, y) scaled by s. */
  transform: (x: number, y: number, s: number) => Transforms3d;
};

/**
 * Works out the rotated, flipped and cropped view of the photo. Everything
 * after this (fit, zoom, border, blur) treats the result as the photo.
 */
function orient(iw: number, ih: number, st: EditState): Oriented {
  const turned = st.rotation === 90 || st.rotation === 270;
  const ow = turned ? ih : iw;
  const oh = turned ? iw : ih;

  let cw = ow;
  let ch = oh;
  if (st.crop) {
    if (ow / oh > st.crop) cw = oh * st.crop;
    else ch = ow / st.crop;
  }
  const cx = ((ow - cw) / 2) * (1 + st.cropX / 100);
  const cy = ((oh - ch) / 2) * (1 + st.cropY / 100);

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
    transform: (x, y, s) => [
      { translateX: x },
      { translateY: y },
      { scale: s },
      { translateX: -cx },
      { translateY: -cy },
      ...flip,
      ...rotate,
    ],
  };
}

// Darken the blurred background slightly so the photo stands out.
const DIM = [0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 1, 0];

type SceneProps = {
  image: SkImage | null;
  width: number;
  height: number;
  state: EditState;
  typeface: SkTypeface | null;
};

/**
 * Everything drawn for one edit, at any size. Every measurement is relative
 * to the output size, so the on-screen preview and the full-resolution export
 * (`drawAsImage(<EditorScene … />)`) always match.
 *
 * For a carousel, `width` is the whole strip (all slides side by side).
 * Border, corners and caption are sized from one slide, so every slide
 * looks like a single post, and the caption goes on the first slide.
 */
export function EditorScene({ image, width, height, state, typeface }: SceneProps) {
  const slides = Math.max(1, Math.round(state.slides));
  const slideW = width / slides;
  const short = Math.min(slideW, height);

  let photo = null;
  let backdrop = null;
  if (image) {
    const iw = image.width();
    const ih = image.height();
    const o = orient(iw, ih, state);
    const pad = Math.round((short * state.padding) / 100);
    const aw = width - 2 * pad;
    const ah = height - 2 * pad;
    const base = state.fit === 'contain' ? Math.min(aw / o.w, ah / o.h) : Math.max(aw / o.w, ah / o.h);
    const s = base * state.zoom;
    const dw = o.w * s;
    const dh = o.h * s;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    // The visible photo box never spills into the border.
    const bx = Math.max(dx, pad);
    const by = Math.max(dy, pad);
    const bw = Math.min(dx + dw, width - pad) - bx;
    const bh = Math.min(dy + dh, height - pad) - by;
    const r = Math.min((state.radius * short) / 1080, bw / 2, bh / 2);

    photo = (
      <Group>
        {state.shadow && state.padding > 0 ? (
          <RoundedRect x={bx} y={by} width={bw} height={bh} r={r} color="black">
            <Shadow dx={0} dy={short * 0.012} blur={short * 0.035} color="rgba(0,0,0,0.5)" shadowOnly />
          </RoundedRect>
        ) : null}
        <Group clip={rrect(rect(bx, by, bw, bh), r, r)}>
          <Group transform={o.transform(dx, dy, s)}>
            <Image image={image} x={0} y={0} width={iw} height={ih} fit="fill">
              <ColorMatrix matrix={state.matrix} />
            </Image>
          </Group>
        </Group>
      </Group>
    );

    if (state.background === 'blur') {
      // The same oriented crop, scaled to cover the whole frame, then blurred.
      const bs = Math.max(width / o.w, height / o.h);
      backdrop = (
        <Group clip={rect(0, 0, width, height)}>
          <Group transform={o.transform((width - o.w * bs) / 2, (height - o.h * bs) / 2, bs)}>
            <Image image={image} x={0} y={0} width={iw} height={ih} fit="fill">
              <Blur blur={Math.max(slideW, height) / 30 / bs} />
              <ColorMatrix matrix={concat(DIM, state.matrix)} />
            </Image>
          </Group>
        </Group>
      );
    }
  }

  return (
    <Group>
      {backdrop ? (
        backdrop
      ) : state.background === 'gradient' ? (
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient start={vec(0, 0)} end={vec(width, height)} colors={[...BRAND_GRADIENT]} />
        </Rect>
      ) : (
        <Fill color={state.color} />
      )}
      {photo}
      <CaptionText caption={state.caption} typeface={typeface} width={slideW} height={height} />
    </Group>
  );
}

/** Draws the caption centered in the area from x = 0 to `width` (the first slide of a carousel). */
function CaptionText({
  caption,
  typeface,
  width,
  height,
}: {
  caption: Caption;
  typeface: SkTypeface | null;
  width: number;
  height: number;
}) {
  const text = caption.text.trim();
  if (!text || !typeface) return null;

  const short = Math.min(width, height);
  let size = (short * caption.size) / 100;
  let font = Skia.Font(typeface, size);
  // Shrink long captions so they fit inside 88% of the width.
  const maxWidth = width * 0.88;
  const measured = font.measureText(text).width;
  if (measured > maxWidth) {
    size = (size * maxWidth) / measured;
    font = Skia.Font(typeface, size);
  }
  const textWidth = font.measureText(text).width;
  const x = (width - textWidth) / 2;
  const center = caption.position === 'top' ? height * 0.12 : caption.position === 'middle' ? height / 2 : height * 0.88;
  const y = center + size * 0.35; // baseline that visually centers capitals and lowercase

  const light = isLight(caption.color);
  return (
    <Group>
      {caption.shadow ? (
        <Text x={x} y={y + size * 0.05} text={text} font={font} color="rgba(0,0,0,0.6)">
          <Blur blur={size * 0.12} />
        </Text>
      ) : null}
      {caption.outline ? (
        <Text
          x={x}
          y={y}
          text={text}
          font={font}
          color={light ? 'rgba(12,19,24,0.9)' : 'rgba(255,255,255,0.95)'}
          style="stroke"
          strokeWidth={size * 0.09}
          strokeJoin="round"
        />
      ) : null}
      <Text x={x} y={y} text={text} font={font} color={caption.color} />
    </Group>
  );
}

function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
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

/** The live preview: the scene inside an on-screen canvas. */
export function EditorCanvas(props: SceneProps) {
  if (props.width <= 0 || props.height <= 0) return null;
  return (
    <Canvas style={{ width: props.width, height: props.height }}>
      <EditorScene {...props} />
    </Canvas>
  );
}
