/** Output sizes for each platform, in pixels. Exports use these exact sizes. */
export type SizePreset = {
  id: string;
  name: string;
  short: string;
  width: number;
  height: number;
  /** Which tab of the size picker lists it. */
  group: SizeGroup;
  /** Part of the original quick-pick row. */
  popular?: boolean;
  /** Help page where the size should be re-checked. */
  source?: string;
  /** True only after someone compared the size with the platform's own help page and wrote down the date. */
  checked?: string;
  /** A size limit the platform asks for, in KB. */
  maxKB?: number;
};

export const SIZE_GROUPS = [
  'Popular',
  'Instagram',
  'Facebook',
  'YouTube',
  'TikTok',
  'Pinterest',
  'X',
  'LinkedIn',
  'Chat & streaming',
  'Marketplaces',
  'Print',
  'Screens',
] as const;
export type SizeGroup = (typeof SIZE_GROUPS)[number];

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-portrait', name: 'Instagram Portrait', short: 'IG Portrait', width: 1080, height: 1350, group: 'Instagram', popular: true },
  { id: 'ig-square', name: 'Instagram Square', short: 'IG Square', width: 1080, height: 1080, group: 'Instagram', popular: true },
  { id: 'story', name: 'Story / Reels / TikTok / Shorts', short: 'Story · TikTok', width: 1080, height: 1920, group: 'TikTok', popular: true },
  { id: 'ig-landscape', name: 'Instagram Landscape', short: 'IG Landscape', width: 1080, height: 566, group: 'Instagram', popular: true },
  { id: 'youtube', name: 'YouTube Thumbnail', short: 'YouTube', width: 1280, height: 720, group: 'YouTube', popular: true },
  { id: 'x-post', name: 'X Post', short: 'X Post', width: 1600, height: 900, group: 'X', popular: true },
  { id: 'pinterest', name: 'Pinterest Pin', short: 'Pinterest', width: 1000, height: 1500, group: 'Pinterest', popular: true },
  { id: 'facebook', name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630, group: 'Facebook', popular: true },
  { id: 'linkedin', name: 'LinkedIn Post', short: 'LinkedIn', width: 1200, height: 627, group: 'LinkedIn', popular: true },
  { id: 'facebook-cover', name: 'Facebook Cover', short: 'FB Cover', width: 1640, height: 624, group: 'Facebook', popular: true },
  { id: 'x-header', name: 'X Header', short: 'X Header', width: 1500, height: 500, group: 'X', popular: true },
  { id: 'linkedin-banner', name: 'LinkedIn Banner', short: 'LI Banner', width: 1584, height: 396, group: 'LinkedIn', popular: true },
  { id: 'youtube-banner', name: 'YouTube Channel Banner', short: 'YT Banner', width: 2560, height: 1440, group: 'YouTube', popular: true },
  { id: 'widescreen', name: 'Widescreen 16:9', short: '16:9', width: 1920, height: 1080, group: 'Screens', popular: true },
  { id: 'print-4x6', name: 'Print 4×6 in', short: 'Print 4×6', width: 1800, height: 1200, group: 'Print', popular: true },
  { id: 'print-8x10', name: 'Print 8×10 in', short: 'Print 8×10', width: 2400, height: 3000, group: 'Print', popular: true },
];

const S = {
  Instagram: 'https://help.instagram.com',
  Facebook: 'https://www.facebook.com/business/help',
  YouTube: 'https://support.google.com/youtube',
  TikTok: 'https://support.tiktok.com',
  Pinterest: 'https://help.pinterest.com',
  X: 'https://help.x.com',
  LinkedIn: 'https://www.linkedin.com/help/linkedin',
  Chat: 'https://support.discord.com',
  Marketplaces: 'https://sellercentral.amazon.com',
  Print: 'https://en.wikipedia.org/wiki/Photographic_print_sizes',
  Screens: 'https://developer.apple.com/design/human-interface-guidelines',
} as const;

const more = (
  id: string,
  group: SizeGroup,
  name: string,
  short: string,
  width: number,
  height: number,
  source: string,
  maxKB?: number,
): SizePreset => ({ id, group, name, short, width, height, source, ...(maxKB ? { maxKB } : {}) });

/**
 * Sizes written from the platforms' public guidance. None is marked `checked` yet:
 * compare each with its help page, then add the date, before calling it official.
 */
export const MORE_SIZES: SizePreset[] = [
  more('ig-grid', 'Instagram', 'Instagram Grid 3:4', 'IG Grid', 1080, 1440, S.Instagram),
  more('ig-profile', 'Instagram', 'Instagram Profile Photo', 'IG Profile', 320, 320, S.Instagram),
  more('fb-square', 'Facebook', 'Facebook Square Post', 'FB Square', 1080, 1080, S.Facebook),
  more('fb-story', 'Facebook', 'Facebook Story', 'FB Story', 1080, 1920, S.Facebook),
  more('fb-event', 'Facebook', 'Facebook Event Cover', 'FB Event', 1920, 1005, S.Facebook),
  more('fb-group', 'Facebook', 'Facebook Group Cover', 'FB Group', 1640, 856, S.Facebook),
  more('fb-profile', 'Facebook', 'Facebook Profile Photo', 'FB Profile', 170, 170, S.Facebook),
  more('yt-profile', 'YouTube', 'YouTube Channel Icon', 'YT Icon', 800, 800, S.YouTube),
  more('yt-shorts', 'YouTube', 'YouTube Shorts Cover', 'Shorts', 1080, 1920, S.YouTube),
  more('tt-profile', 'TikTok', 'TikTok Profile Photo', 'TT Profile', 200, 200, S.TikTok),
  more('pin-square', 'Pinterest', 'Pinterest Square Pin', 'Pin Square', 1000, 1000, S.Pinterest),
  more('pin-long', 'Pinterest', 'Pinterest Long Pin', 'Pin Long', 1000, 2100, S.Pinterest),
  more('x-profile', 'X', 'X Profile Photo', 'X Profile', 400, 400, S.X),
  more('li-square', 'LinkedIn', 'LinkedIn Square Post', 'LI Square', 1200, 1200, S.LinkedIn),
  more('li-company', 'LinkedIn', 'LinkedIn Company Cover', 'LI Company', 1128, 191, S.LinkedIn),
  more('li-profile', 'LinkedIn', 'LinkedIn Profile Photo', 'LI Profile', 400, 400, S.LinkedIn),
  more('wa-profile', 'Chat & streaming', 'WhatsApp Profile Photo', 'WA Profile', 500, 500, S.Chat),
  more('dc-icon', 'Chat & streaming', 'Discord Server Icon', 'Discord Icon', 512, 512, S.Chat),
  more('dc-banner', 'Chat & streaming', 'Discord Server Banner', 'Discord Banner', 960, 540, S.Chat),
  more('twitch-banner', 'Chat & streaming', 'Twitch Profile Banner', 'Twitch Banner', 1200, 480, S.Chat),
  more('twitch-offline', 'Chat & streaming', 'Twitch Offline Screen', 'Twitch Offline', 1920, 1080, S.Chat),
  more('amazon', 'Marketplaces', 'Amazon Main Image', 'Amazon', 2000, 2000, S.Marketplaces, 10240),
  more('etsy', 'Marketplaces', 'Etsy Listing Photo', 'Etsy', 2700, 2025, S.Marketplaces, 1024),
  more('etsy-icon', 'Marketplaces', 'Etsy Shop Icon', 'Etsy Icon', 500, 500, S.Marketplaces),
  more('etsy-banner', 'Marketplaces', 'Etsy Shop Banner', 'Etsy Banner', 3360, 840, S.Marketplaces),
  more('ebay', 'Marketplaces', 'eBay Listing Photo', 'eBay', 1600, 1600, S.Marketplaces),
  more('shopify', 'Marketplaces', 'Shopify Product Image', 'Shopify', 2048, 2048, S.Marketplaces),
  more('poshmark', 'Marketplaces', 'Poshmark Listing Photo', 'Poshmark', 1200, 1200, S.Marketplaces),
  more('depop', 'Marketplaces', 'Depop Listing Photo', 'Depop', 1280, 1280, S.Marketplaces),
  more('mercari', 'Marketplaces', 'Mercari Listing Photo', 'Mercari', 1200, 1200, S.Marketplaces),
  more('walmart', 'Marketplaces', 'Walmart Item Image', 'Walmart', 2200, 2200, S.Marketplaces),
  more('print-5x7', 'Print', 'Print 5×7 in', 'Print 5×7', 2100, 1500, S.Print),
  more('print-a4', 'Print', 'Print A4', 'Print A4', 3508, 2480, S.Print),
  more('print-a5', 'Print', 'Print A5', 'Print A5', 2480, 1748, S.Print),
  more('passport-us', 'Print', 'US Passport Photo 2×2 in', 'US Passport', 600, 600, S.Print),
  more('iphone-wallpaper', 'Screens', 'iPhone Wallpaper', 'iPhone Wall', 1170, 2532, S.Screens),
  more('android-wallpaper', 'Screens', 'Android Wallpaper', 'Android Wall', 1080, 2400, S.Screens),
  more('desktop-4k', 'Screens', 'Desktop 4K', '4K', 3840, 2160, S.Screens),
  more('app-icon', 'Screens', 'App Icon', 'App Icon', 1024, 1024, S.Screens),
];

/** Every size the picker can show. */
export const ALL_SIZES: SizePreset[] = [...SIZE_PRESETS, ...MORE_SIZES];

export function sizesIn(group: SizeGroup): SizePreset[] {
  return group === 'Popular' ? SIZE_PRESETS.filter((p) => p.popular) : ALL_SIZES.filter((p) => p.group === group);
}

/** File-size limits offered on export, in KB of 1,024 bytes (so 1024 is 1 MB). */
export const KB_LIMITS = [100, 200, 500, 1024] as const;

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
