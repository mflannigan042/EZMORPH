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
  { id: 'story', name: 'Story / Reel / TikTok', short: 'Story', width: 1080, height: 1920 },
  { id: 'youtube', name: 'YouTube Thumbnail', short: 'YouTube', width: 1280, height: 720 },
  { id: 'x-post', name: 'X Post', short: 'X Post', width: 1600, height: 900 },
  { id: 'pinterest', name: 'Pinterest Pin', short: 'Pinterest', width: 1000, height: 1500 },
  { id: 'facebook', name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630 },
  { id: 'linkedin', name: 'LinkedIn Post', short: 'LinkedIn', width: 1200, height: 627 },
];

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
