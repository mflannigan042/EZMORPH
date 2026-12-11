/** Output sizes for each platform, in pixels. Exports use these exact sizes. */
export type SizePreset = {
  id: string;
  name: string;
  short: string;
  width: number;
  height: number;
};

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-portrait', name: 'Instagram Portrait', short: 'IG Portrait', width: 1080, height: 1350 },
  { id: 'ig-square', name: 'Instagram Square', short: 'IG Square', width: 1080, height: 1080 },
  { id: 'story', name: 'Story / Reels / TikTok / Shorts', short: 'Story · TikTok', width: 1080, height: 1920 },
  { id: 'ig-landscape', name: 'Instagram Landscape', short: 'IG Landscape', width: 1080, height: 566 },
  { id: 'youtube', name: 'YouTube Thumbnail', short: 'YouTube', width: 1280, height: 720 },
  { id: 'x-post', name: 'X Post', short: 'X Post', width: 1600, height: 900 },
  { id: 'pinterest', name: 'Pinterest Pin', short: 'Pinterest', width: 1000, height: 1500 },
  { id: 'facebook', name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630 },
  { id: 'linkedin', name: 'LinkedIn Post', short: 'LinkedIn', width: 1200, height: 627 },
  { id: 'facebook-cover', name: 'Facebook Cover', short: 'FB Cover', width: 1640, height: 624 },
  { id: 'x-header', name: 'X Header', short: 'X Header', width: 1500, height: 500 },
  { id: 'linkedin-banner', name: 'LinkedIn Banner', short: 'LI Banner', width: 1584, height: 396 },
  { id: 'youtube-banner', name: 'YouTube Channel Banner', short: 'YT Banner', width: 2560, height: 1440 },
  { id: 'widescreen', name: 'Widescreen 16:9', short: '16:9', width: 1920, height: 1080 },
  { id: 'print-4x6', name: 'Print 4×6 in', short: 'Print 4×6', width: 1800, height: 1200 },
  { id: 'print-8x10', name: 'Print 8×10 in', short: 'Print 8×10', width: 2400, height: 3000 },
];

/** Limits for a custom output size, in pixels. */
export const CUSTOM_MIN = 64;
export const CUSTOM_MAX = 4096;

export const BORDER_COLORS = [
  '#FFFFFF',
  '#141E25',
  '#D8A164',
  '#9F5437',
  '#25424B',
  '#3CC3DC',
  '#F3EDE5',
  '#E85D75',
] as const;

/** Brand gradient used for the gradient border option. */
export const BRAND_GRADIENT = ['#F0A54E', '#9F5437', '#25424B'] as const;
