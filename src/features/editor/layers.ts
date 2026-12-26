import type { WordShape } from './wordShapes.ts';

/**
 * Text and sticker layers drawn over or behind the photo. Kept free of React and Skia
 * so the data rules can be tested directly.
 *
 * Positions are the layer's center as a fraction of the whole canvas (all
 * slides of a carousel side by side), so a layer can sit on any slide and
 * keeps its place at any export size. `size` is a % of one slide's shorter side.
 */

export type TextAlign = 'left' | 'center' | 'right';
export type TextShape = 'none' | 'box' | 'rounded' | 'pill';
export type TextBorder = 'none' | 'solid' | 'double' | 'dashed' | 'dotted' | 'corners' | 'glow';

type Base = { id: string; x: number; y: number; size: number; rotation: number; behind?: boolean };

export type TextLayer = Base & {
  kind: 'text';
  text: string;
  fontId: string;
  color: string;
  align: TextAlign;
  outline: boolean;
  shadow: boolean;
  shape: TextShape;
  shapeColor: string;
  // Optional, so projects saved before these existed still open.
  wordShape?: WordShape;
  border?: TextBorder;
  borderColor?: string;
  borderWidth?: number; // 1..10
};
export type ShapeLayer = Base & { kind: 'shape'; shape: ShapeId; color: string };
export type EmojiLayer = Base & { kind: 'emoji'; emoji: string };
export type Layer = TextLayer | ShapeLayer | EmojiLayer;

/**
 * Original sticker shapes, drawn in a 100 × 100 box (SVG path syntax).
 * `stroke` shapes are outlines (frames), drawn with a line instead of filled.
 */
export const SHAPES = [
  { id: 'circle', name: 'Circle', glyph: '●', path: 'M50 5 A45 45 0 1 1 49.99 5 Z' },
  { id: 'square', name: 'Square', glyph: '■', path: 'M18 5 H82 Q95 5 95 18 V82 Q95 95 82 95 H18 Q5 95 5 82 V18 Q5 5 18 5 Z' },
  { id: 'star', name: 'Star', glyph: '★', path: starPath(5, 47, 20) },
  { id: 'heart', name: 'Heart', glyph: '♥', path: 'M50 90 C20 68 4 50 4 31 C4 16 15 6 29 6 C39 6 46 12 50 20 C54 12 61 6 71 6 C85 6 96 16 96 31 C96 50 80 68 50 90 Z' },
  { id: 'sparkle', name: 'Sparkle', glyph: '✦', path: 'M50 2 C54 34 66 46 98 50 C66 54 54 66 50 98 C46 66 34 54 2 50 C34 46 46 34 50 2 Z' },
  { id: 'burst', name: 'Burst', glyph: '✹', path: starPath(14, 48, 36) },
  { id: 'bubble', name: 'Bubble', glyph: '💬', path: 'M20 10 H80 Q94 10 94 24 V60 Q94 74 80 74 H44 L22 92 L26 74 H20 Q6 74 6 60 V24 Q6 10 20 10 Z' },
  { id: 'arrow', name: 'Arrow', glyph: '➜', path: 'M4 38 H58 V16 L96 50 L58 84 V62 H4 Z' },
  { id: 'pointer', name: 'Pointer', glyph: '➤', path: 'M6 44 H74 V28 L96 50 L74 72 V56 H6 Z' },
  { id: 'curve', name: 'Curved arrow', glyph: '↷', path: 'M10 80 C10 40 36 18 66 22 L66 8 L94 32 L66 56 L66 40 C44 36 26 52 26 80 Z' },
  { id: 'frame', name: 'Frame', glyph: '▢', path: 'M6 6 H94 V94 H6 Z', stroke: true },
  { id: 'rounded-frame', name: 'Soft frame', glyph: '▢', path: 'M22 6 H78 Q94 6 94 22 V78 Q94 94 78 94 H22 Q6 94 6 78 V22 Q6 6 22 6 Z', stroke: true },
  { id: 'ring', name: 'Ring', glyph: '○', path: 'M50 6 A44 44 0 1 1 49.99 6 Z', stroke: true },
  { id: 'corners', name: 'Corners', glyph: '⌜', path: 'M6 30 V6 H30 M70 6 H94 V30 M94 70 V94 H70 M30 94 H6 V70', stroke: true },
  { id: 'underline', name: 'Underline', glyph: '﹏', path: 'M4 60 C24 40 40 76 60 56 C72 44 84 52 96 46', stroke: true },
] as const;

export type ShapeId = (typeof SHAPES)[number]['id'];

/** Emoji offered as stickers (drawn with the emoji font). */
export const EMOJI = ['😀', '😍', '🥳', '😎', '🤩', '😂', '🔥', '✨', '❤️', '💯', '👍', '🙌', '🎉', '🌸', '🌈', '☀️', '⭐', '📸', '🍕', '☕', '🎂', '🏖️', '🐶', '🎵'];

function starPath(points: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

let counter = 0;
export function layerId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}

/** Where a new layer goes: the middle of the first slide, nudged down so new layers don't stack exactly. */
export function startPosition(slides: number, existing: number): { x: number; y: number } {
  return { x: 0.5 / Math.max(1, slides), y: 0.5 + ((existing % 5) - 2) * 0.08 };
}

export function newText(slides: number, existing: number): TextLayer {
  return {
    kind: 'text',
    id: layerId(),
    ...startPosition(slides, existing),
    size: 8,
    rotation: 0,
    text: 'Your text',
    fontId: 'lexend',
    color: '#FFFFFF',
    align: 'center',
    outline: false,
    shadow: true,
    shape: 'none',
    shapeColor: '#141E25',
  };
}

export function newShape(shape: ShapeId, slides: number, existing: number): ShapeLayer {
  return {
    kind: 'shape',
    id: layerId(),
    ...startPosition(slides, existing),
    size: 30,
    rotation: 0,
    shape,
    color: '#FFFFFF',
  };
}

export function newEmoji(emoji: string, slides: number, existing: number): EmojiLayer {
  return { kind: 'emoji', id: layerId(), ...startPosition(slides, existing), size: 22, rotation: 0, emoji };
}

type OldCaption = {
  text?: string;
  fontId?: string;
  size?: number;
  color?: string;
  outline?: boolean;
  shadow?: boolean;
  position?: 'top' | 'middle' | 'bottom';
};

/**
 * Layers for a project saved before layers existed: its single caption
 * (always on the first slide) becomes one text layer in the same place.
 */
export function layersFromSaved(saved: { layers?: unknown; caption?: OldCaption; slides?: number }): Layer[] {
  if (Array.isArray(saved.layers)) return saved.layers as Layer[];
  const c = saved.caption;
  if (!c?.text?.trim()) return [];
  const slides = Math.max(1, Math.round(saved.slides ?? 1));
  return [
    {
      ...newText(slides, 2),
      x: 0.5 / slides,
      y: c.position === 'top' ? 0.12 : c.position === 'middle' ? 0.5 : 0.88,
      text: c.text,
      fontId: c.fontId ?? 'lexend',
      size: c.size ?? 7,
      color: c.color ?? '#FFFFFF',
      outline: c.outline ?? false,
      shadow: c.shadow ?? true,
    },
  ];
}

export type Box = { cx: number; cy: number; w: number; h: number; rotation: number };

/** The topmost layer whose (rotated) box contains the point, or null. Boxes are in the same order as the layers. */
export function hitTest(boxes: Box[], px: number, py: number, slop = 0): number | null {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    const a = (-b.rotation * Math.PI) / 180;
    const dx = px - b.cx;
    const dy = py - b.cy;
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= b.w / 2 + slop && Math.abs(ly) <= b.h / 2 + slop) return i;
  }
  return null;
}

export type Move = 'forward' | 'backward';

/**
 * Moves a layer one step in the stack. The stack is the layers behind the
 * photo (bottom first), then the photo, then the layers in front, so a step
 * can take a layer past the photo. Returns the same list at either end.
 */
export function moveLayer(layers: Layer[], id: string, move: Move): Layer[] {
  const behind = layers.filter((l) => l.behind);
  const front = layers.filter((l) => !l.behind);
  const isBehind = behind.some((l) => l.id === id);
  const group = isBehind ? behind : front;
  const i = group.findIndex((l) => l.id === id);
  if (i < 0) return layers;
  const layer = group[i];
  const to = i + (move === 'forward' ? 1 : -1);
  if (to >= 0 && to < group.length) {
    group[i] = group[to];
    group[to] = layer;
  } else if (isBehind && move === 'forward') {
    behind.splice(i, 1);
    front.unshift({ ...layer, behind: false });
  } else if (!isBehind && move === 'backward') {
    front.splice(i, 1);
    behind.push({ ...layer, behind: true });
  } else {
    return layers;
  }
  return [...behind, ...front];
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
