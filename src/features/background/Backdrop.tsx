import { Blur, ColorMatrix, Fill, FilterMode, Group, Image, LinearGradient, MipmapMode, Rect, Skia, rect, vec, type SkImage, type Transforms3d } from '@shopify/react-native-skia';

import { Colors } from '@/constants/theme';
import { artBackground } from '@/features/art/artIds';

import { backgroundImage } from './photo';
import { shapeOf, shapeOutline } from './shape';
import { blurOf, gradientColors, type BackdropSettings, type BackgroundKind } from './spec';

/** The current photo as the screen sees it: `transform` draws it, scaled by `s`, with its top left at (x, y). */
export type CurrentPhoto = { image: SkImage; w: number; h: number; transform: (x: number, y: number, s: number) => Transforms3d; matrix?: number[] };

type Props = BackdropSettings & {
  kind: BackgroundKind;
  color: string;
  current: CurrentPhoto | null;
  width: number;
  height: number;
  /** What blur strength is measured against: the longer side of one slide. */
  span: number;
  /** On screen only: this backdrop already drawn (it is blurred, so a small picture will do), without its outline. */
  ready?: SkImage | null;
};

// Darken a blurred photo slightly so what is in front stands out.
const DIM = [0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 1, 0];

/**
 * Everything behind the photo: a photo, a color, a gradient, or nothing. A blurred color or gradient is
 * laid thinly over the blurred photo, since a flat color on its own has nothing to blur.
 */
export function Backdrop(props: Props) {
  if (props.kind === 'transparent') return null;
  const d = shapeOutline(shapeOf(props.bgShape), props.width, props.height);
  const clip = d ? Skia.Path.MakeFromSVGString(d) : null;
  const inside = props.ready ? (
    <Image image={props.ready} x={0} y={0} width={props.width} height={props.height} fit="fill" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }} />
  ) : (
    <Painted {...props} />
  );
  return clip ? (
    <Group clip={clip}>
      {inside}
    </Group>
  ) : (
    inside
  );
}

/** The backdrop before it is cut to its outline. */
export function Painted({ kind, color, current, width, height, span, ...s }: Props) {
  'use no memo'; // the picture is read from a store that fills later
  const blur = blurOf(kind, s.bgBlur);
  const custom = s.bgPhoto ? backgroundImage(s.bgPhoto) : null;
  // Our own background takes a moment to load. Until then a dark fill, not the photo it replaces.
  if (kind === 'blur' && !custom && artBackground(s.bgPhoto)) return <Fill color={Colors.raised} />;
  const photo: CurrentPhoto | null = custom
    ? { image: custom, w: custom.width(), h: custom.height(), transform: (x, y, k) => [{ translateX: x }, { translateY: y }, { scale: k }] }
    : current;
  const showPhoto = photo !== null && (kind === 'blur' || blur > 0);

  let picture = null;
  if (showPhoto) {
    const k = Math.max(width / photo.w, height / photo.h) * (s.bgZoom ?? 1);
    picture = (
      <Group clip={rect(0, 0, width, height)}>
        <Group transform={photo.transform((width - photo.w * k) / 2, (height - photo.h * k) / 2, k)}>
          <Image image={photo.image} x={0} y={0} width={photo.image.width()} height={photo.image.height()} fit="fill">
            {blur > 0 ? <Blur blur={((span / 30) * (blur / 100)) / k} mode="clamp" /> : null}
            {blur > 0 ? <ColorMatrix matrix={DIM} /> : null}
            {photo.matrix ? <ColorMatrix matrix={photo.matrix} /> : null}
          </Image>
        </Group>
      </Group>
    );
  }
  if (kind === 'blur') return picture;

  const opacity = picture ? 0.65 : 1;
  return (
    <Group>
      {picture}
      {kind === 'gradient' ? (
        <Rect x={0} y={0} width={width} height={height} opacity={opacity}>
          <LinearGradient start={vec(0, 0)} end={vec(width, height)} colors={gradientColors(s)} />
        </Rect>
      ) : (
        <Group opacity={opacity}>
          <Fill color={color} />
        </Group>
      )}
    </Group>
  );
}
