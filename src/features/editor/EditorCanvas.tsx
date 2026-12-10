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
  rect,
  rrect,
  vec,
  type SkImage,
} from '@shopify/react-native-skia';

import { BRAND_GRADIENT } from '@/constants/presets';
import { concat } from '@/features/editor/looks';

export type Background = 'blur' | 'color' | 'gradient';
export type FitMode = 'contain' | 'cover';

export type EditState = {
  fit: FitMode;
  zoom: number; // 0.5..2
  background: Background;
  color: string;
  padding: number; // border width, % of the shorter side (0..25)
  radius: number; // corner radius in px at 1080 wide (0..80)
  shadow: boolean;
  matrix: number[]; // color matrix from the look + adjustments
};

// Darken the blurred background slightly so the photo stands out.
const DIM = [0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 1, 0];

/**
 * Draws the edited photo at any size. The same component renders the live
 * preview and (next step) the full-resolution export, so both always match.
 */
export function EditorCanvas({
  image,
  width,
  height,
  state,
}: {
  image: SkImage | null;
  width: number;
  height: number;
  state: EditState;
}) {
  if (width <= 0 || height <= 0) return null;
  const short = Math.min(width, height);

  let photo = null;
  if (image) {
    const iw = image.width();
    const ih = image.height();
    const pad = Math.round((short * state.padding) / 100);
    const aw = width - 2 * pad;
    const ah = height - 2 * pad;
    const base = state.fit === 'contain' ? Math.min(aw / iw, ah / ih) : Math.max(aw / iw, ah / ih);
    const s = base * state.zoom;
    const dw = iw * s;
    const dh = ih * s;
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
          <Image image={image} x={dx} y={dy} width={dw} height={dh} fit="fill">
            <ColorMatrix matrix={state.matrix} />
          </Image>
        </Group>
      </Group>
    );
  }

  return (
    <Canvas style={{ width, height }}>
      {state.background === 'blur' && image ? (
        <Image image={image} x={0} y={0} width={width} height={height} fit="cover">
          <Blur blur={Math.max(width, height) / 30} />
          <ColorMatrix matrix={concat(DIM, state.matrix)} />
        </Image>
      ) : state.background === 'gradient' ? (
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient start={vec(0, 0)} end={vec(width, height)} colors={[...BRAND_GRADIENT]} />
        </Rect>
      ) : (
        <Fill color={state.color} />
      )}
      {photo}
    </Canvas>
  );
}
