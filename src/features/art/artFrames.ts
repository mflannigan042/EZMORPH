/** The borders made of our own pictures (drawn by scripts/art/), and which pictures each is laid from. */
export type FrameArtId =
  | 'board-rustic'
  | 'board-cabin'
  | 'folk'
  | 'folk-stud'
  | 'painted-yellow'
  | 'yellow-stud'
  | 'painted-red'
  | 'red-stud'
  | 'paisley'
  | 'paisley-stud'
  | 'gold-bar'
  | 'gold-corner'
  | 'gold-crest'
  | 'flourish-line'
  | 'flourish-arm'
  | 'violet-line'
  | 'violet-vine'
  | 'violet-bud'
  | 'violet-root'
  | 'chains'
  | 'sun'
  | 'mesh'
  | 'plates'
  | 'paper'
  | 'tape';

/** Every measure is in border widths, so a border keeps its look at any width. */
export type ArtFrame = {
  id: string;
  name: string;
  /** The border width it starts at, in percent, so its detail can be made out. */
  start?: number;
  /** A picture that repeats along each side, `long` before it repeats. */
  strip?: {
    art: FrameArtId;
    long: number;
    /** How deep the picture goes; 1 is the border's width. */
    deep?: number;
    /** It fills the whole band, edge to edge. */
    solid?: boolean;
    /** Where the pattern's flowers are, and how many to a repeat. Each side then holds a whole number of them, with one on every corner. */
    motif?: { depth: number; count: number };
    /** Boards: the grain runs on, mirrored, and each side gets its own light. */
    grain?: boolean;
  };
  /** Boards that meet square, with nails, instead of at a slant. */
  nailed?: boolean;
  /** A drawing that runs both ways from a corner, or from the middle of a side, as mirror pictures. */
  arms?: { art: FrameArtId; from: 'corners' | 'two corners' | 'middles'; long: number; deep: number; /** The most of a side it may take. */ share: number; /** The strip stops where it begins. */ instead?: boolean }[];
  /** A round picture on every corner. */
  stud?: { art: FrameArtId; size: number; depth: number };
  /** A vine that climbs from the bottom right corner in place of the strip. */
  vine?: { art: FrameArtId; long: number; end: FrameArtId; root: FrameArtId };
  /** One picture behind the whole band. `size` is how wide it is; without it, it covers the canvas once. */
  surface?: { art: FrameArtId; size?: number; rim: string };
  /** Tape over the top, and a deeper bottom edge, like an instant photo. */
  taped?: FrameArtId;
  /** Drawn behind the pictures, so no light shows between them. */
  base?: string;
};

export const ART_FRAMES: readonly ArtFrame[] = [
  { id: 'rustic-planks', name: 'Rustic planks', strip: { art: 'board-rustic', long: 12, solid: true, grain: true }, nailed: true, base: '#2A1610' },
  { id: 'cabin-wood', name: 'Cabin wood', strip: { art: 'board-cabin', long: 12, solid: true, grain: true }, base: '#2A1610' },
  {
    id: 'ornate-gold',
    name: 'Ornate gold',
    start: 13,
    strip: { art: 'gold-bar', long: 0.6, motif: { depth: 0.76, count: 1 } },
    arms: [
      { art: 'gold-crest', from: 'middles', long: 1.2, deep: 1, share: 0.14 },
      { art: 'gold-corner', from: 'corners', long: 3.3, deep: 1.7, share: 0.36 },
    ],
  },
  {
    id: 'gold-flourish',
    name: 'Gold flourish',
    start: 13,
    strip: { art: 'flourish-line', long: 0.4, deep: 1.5 },
    arms: [{ art: 'flourish-arm', from: 'two corners', long: 5.6, deep: 1.5, share: 0.72, instead: true }],
  },
  { id: 'folk-flowers', name: 'Folk flowers', start: 15, strip: { art: 'folk', long: 1.8, solid: true, motif: { depth: 0.33, count: 2 } }, stud: { art: 'folk-stud', size: 0.5, depth: 0.33 }, base: '#33242A' },
  { id: 'painted-yellow', name: 'Painted yellow', start: 15, strip: { art: 'painted-yellow', long: 1.2, solid: true, motif: { depth: 0.34, count: 2 } }, stud: { art: 'yellow-stud', size: 0.4, depth: 0.34 }, base: '#15151A' },
  { id: 'painted-red', name: 'Painted red', start: 15, strip: { art: 'painted-red', long: 1.2, solid: true, motif: { depth: 0.34, count: 2 } }, stud: { art: 'red-stud', size: 0.4, depth: 0.34 }, base: '#15151A' },
  { id: 'paisley', name: 'Paisley', start: 15, strip: { art: 'paisley', long: 1.1, solid: true, motif: { depth: 0.33, count: 1 } }, stud: { art: 'paisley-stud', size: 0.4, depth: 0.33 }, base: '#17140F' },
  { id: 'violet-vine', name: 'Violet vine', start: 13, strip: { art: 'violet-line', long: 0.48, motif: { depth: 0.5, count: 1 } }, vine: { art: 'violet-vine', long: 1.5, end: 'violet-bud', root: 'violet-root' } },
  { id: 'sun-chains', name: 'Sun and chains', start: 12, strip: { art: 'chains', long: 0.44, motif: { depth: 0.5, count: 1 } }, stud: { art: 'sun', size: 1.16, depth: 0.56 } },
  { id: 'taped-photo', name: 'Taped photo', surface: { art: 'paper', rim: 'rgba(60,42,16,0.55)' }, taped: 'tape' },
  { id: 'rusty-mesh', name: 'Rusty mesh', surface: { art: 'mesh', size: 2.4, rim: '#0A0807' }, base: '#0B0909' },
  { id: 'molten-plates', name: 'Molten plates', surface: { art: 'plates', size: 2.4, rim: '#1A0C05' }, base: '#2C1B13' },
];

/** The pictures a border needs. */
export const artOf = (s: ArtFrame): FrameArtId[] =>
  [s.surface?.art, s.strip?.art, ...(s.arms ?? []).map((a) => a.art), s.stud?.art, s.vine?.art, s.vine?.end, s.vine?.root, s.taped].filter((a) => a !== undefined);
