import { LIBRARY } from './sizeLibrary.ts';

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
  /** Date (YYYY-MM-DD) someone compared the size with `source`, the platform's own help page. Absent means not compared yet. */
  checked?: string;
  /** What the platform's own help page says about the area that stays visible or gets covered. Only written from an official page. */
  safeZone?: string;
  /** A size limit the platform asks for, in KB. Only set where an official page states it. */
  maxKB?: number;
  /** Which file types the platform's own help page accepts, and anything it says about transparency. Only written from an official page (docs/FORMATS.md has the page and date). */
  formatNote?: string;
};

/** A destination, such as "Instagram" or "Steam". `Popular` is the quick-pick row. */
export type SizeGroup = string;


/** Date the sizes marked `checked` were compared with the pages below. */
const CHECKED_ON = '2026-12-18';
const IG_FEED = 'https://www.facebook.com/business/help/430958953753149';
const IG_STORIES = 'https://www.facebook.com/business/help/2222978001316177';
const META_RATIOS = 'https://www.facebook.com/business/help/682655495435254';
const META_MIN_PX = 'https://www.facebook.com/business/help/469767027114079';
const X_ADS = 'https://help.x.com/en/business-and-advertising/creative-ad-specifications';
const X_PHOTOS = 'https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo';
const YT_THUMB = 'https://support.google.com/youtube/answer/72431';
const YT_BRANDING = 'https://support.google.com/youtube/answer/10456525';
const PIN_SPECS = 'https://help.pinterest.com/en/business/article/pinterest-product-specs';
const LI_BANNER = 'https://www.linkedin.com/help/linkedin/answer/a549049';
const DISCORD_BANNER = 'https://support.discord.com/hc/en-us/articles/360028716472-Server-Banners';
const SHOPIFY_MEDIA = 'https://help.shopify.com/en/manual/products/product-media/product-media-types';
const SNAP_ADS = 'https://forbusiness.snapchat.com/advertising/ad-formats';
const IG_RES = 'https://help.instagram.com/1631821640426723';
const TWITCH_SETUP = 'https://help.twitch.tv/s/article/channel-page-setup';
const AMAZON_IMG = 'https://sellercentral.amazon.com/help/hub/reference/external/G1881';
const ETSY_IMG = 'https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop';
const EBAY_PHOTOS = 'https://export.ebay.com/en/first-steps/manage-listings/photo-tips/';
const WALMART_IMG = 'https://marketplacelearn.walmart.com/guides/Item%20setup/Item%20content,%20imagery,%20and%20media/Product-detail-page:-Image-guidelines-&-requirements';
const PLAY_ASSETS = 'https://support.google.com/googleplay/android-developer/answer/9866151';

const FMT_ETSY = 'Etsy lists JPG, GIF, PNG, SVG and HEIC. It does not list WebP, and transparent areas of a PNG show as black.';
const FMT_AMAZON = 'Amazon accepts JPEG (recommended), TIFF, PNG and non-animated GIF. It does not list WebP.';
const FMT_WALMART = 'Walmart accepts JPEG, JPG, PNG and BMP, not GIF, and 5 MB or less. It does not list WebP.';
const FMT_PINTEREST = 'Pinterest accepts BMP, JPEG, PNG, TIFF and WebP, up to 20 MB on the web.';
const FMT_TWITCH = 'Twitch accepts a JPEG, PNG or GIF profile picture of 10 MB or less. It does not list WebP.';
const FMT_YT_PROFILE = 'YouTube accepts a JPG, GIF, BMP or PNG profile picture of 15 MB or less. It does not list WebP.';
const FMT_PLAY_ICON = 'Google Play wants a 32-bit PNG (alpha allowed) of 1,024 KB or less.';
const FMT_PLAY_SHOT = 'Google Play screenshots are JPEG or 24-bit PNG with no alpha, 8 MB or less, each side 320 to 3,840 px.';

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-portrait', name: 'Instagram Portrait', short: 'IG Portrait', width: 1080, height: 1350, group: 'Instagram', popular: true, source: IG_FEED, checked: CHECKED_ON },
  { id: 'ig-square', name: 'Instagram Square', short: 'IG Square', width: 1080, height: 1080, group: 'Instagram', popular: true, source: IG_FEED, checked: CHECKED_ON },
  { id: 'story', name: 'Story / Reels / TikTok / Shorts', short: 'Story · TikTok', width: 1080, height: 1920, group: 'TikTok', popular: true, source: IG_STORIES, checked: CHECKED_ON },
  { id: 'ig-landscape', name: 'Instagram Landscape', short: 'IG Landscape', width: 1080, height: 566, group: 'Instagram', popular: true, source: IG_FEED, checked: CHECKED_ON },
  { id: 'youtube', name: 'YouTube Thumbnail', short: 'YouTube', width: 1280, height: 720, group: 'YouTube', popular: true, source: YT_THUMB, checked: CHECKED_ON },
  { id: 'x-post', name: 'X Post', short: 'X Post', width: 1920, height: 1080, group: 'X', popular: true, source: X_ADS, checked: CHECKED_ON },
  { id: 'pinterest', name: 'Pinterest Pin', short: 'Pinterest', width: 1000, height: 1500, group: 'Pinterest', popular: true, source: PIN_SPECS, checked: CHECKED_ON, formatNote: FMT_PINTEREST },
  { id: 'facebook', name: 'Facebook Post', short: 'Facebook', width: 1200, height: 630, group: 'Facebook', popular: true, source: META_RATIOS, checked: CHECKED_ON },
  { id: 'linkedin', name: 'LinkedIn Post', short: 'LinkedIn', width: 1200, height: 627, group: 'LinkedIn', popular: true },
  { id: 'facebook-cover', name: 'Facebook Cover', short: 'FB Cover', width: 1640, height: 624, group: 'Facebook', popular: true },
  { id: 'x-header', name: 'X Header', short: 'X Header', width: 1500, height: 500, group: 'X', popular: true, source: X_PHOTOS, checked: CHECKED_ON, safeZone: 'X says up to 60 px at the top and bottom of the header can be cropped, depending on the screen and browser.' },
  { id: 'linkedin-banner', name: 'LinkedIn Banner', short: 'LI Banner', width: 1584, height: 396, group: 'LinkedIn', popular: true, source: LI_BANNER, checked: CHECKED_ON },
  { id: 'youtube-banner', name: 'YouTube Channel Banner', short: 'YT Banner', width: 2560, height: 1440, group: 'YouTube', popular: true, source: YT_BRANDING, checked: CHECKED_ON, safeZone: 'YouTube lists a 1235 × 338 px safe area for text and logos. Keep them in the middle of the banner.' },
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
  Poshmark: 'https://support.poshmark.com',
  Depop: 'https://www.depop.com',
  Mercari: 'https://www.mercari.com/us/help_center',
  WhatsApp: 'https://faq.whatsapp.com',
  Twitch: 'https://help.twitch.tv',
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
  checked?: string,
  formatNote?: string,
): SizePreset => ({
  id,
  group,
  name,
  short,
  width,
  height,
  source,
  ...(maxKB ? { maxKB } : {}),
  ...(checked ? { checked } : {}),
  ...(formatNote ? { formatNote } : {}),
});

/** The host of a preset's help page, for a short "checked against" line. */
export function sourceHost(source: string | undefined): string | null {
  if (!source) return null;
  const m = /^https:\/\/([^/]+)/.exec(source);
  return m ? m[1].replace(/^www\./, '') : null;
}

/** One line telling the person whether a size was compared with the platform's help page. */
export function describeCheck(p: Pick<SizePreset, 'checked' | 'source'>): string | null {
  const host = sourceHost(p.source);
  if (!host) return null;
  return p.checked
    ? `Compared with ${host} on ${p.checked}.`
    : `Not yet compared with ${host}. Check the platform before you post.`;
}

/**
 * Sizes written from the platforms' public guidance. A size is marked `checked` only when an
 * official help page for it was read and the size matched it (see docs/DECISIONS.md). The rest
 * point at the platform's help centre and stay unmarked until someone compares them.
 */
export const MORE_SIZES: SizePreset[] = [
  more('ig-grid', 'Instagram', 'Instagram Grid 3:4', 'IG Grid', 1080, 1440, IG_RES, undefined, CHECKED_ON),
  more('ig-profile', 'Instagram', 'Instagram Profile Photo', 'IG Profile', 320, 320, S.Instagram),
  more('fb-square', 'Facebook', 'Facebook Square Post', 'FB Square', 1080, 1080, META_MIN_PX, undefined, CHECKED_ON),
  more('fb-story', 'Facebook', 'Facebook Story', 'FB Story', 1080, 1920, META_RATIOS, undefined, CHECKED_ON),
  more('fb-event', 'Facebook', 'Facebook Event Cover', 'FB Event', 1920, 1005, S.Facebook),
  more('fb-group', 'Facebook', 'Facebook Group Cover', 'FB Group', 1640, 856, S.Facebook),
  more('fb-profile', 'Facebook', 'Facebook Profile Photo', 'FB Profile', 170, 170, S.Facebook),
  more('yt-profile', 'YouTube', 'YouTube Channel Icon', 'YT Icon', 800, 800, YT_BRANDING, undefined, undefined, FMT_YT_PROFILE),
  more('yt-shorts', 'YouTube', 'YouTube Shorts Cover', 'Shorts', 1080, 1920, S.YouTube),
  more('snap-story', 'Snapchat', 'Snapchat Snap / Story', 'Snap · Story', 1080, 1920, SNAP_ADS, undefined, CHECKED_ON),
  more('tt-profile', 'TikTok', 'TikTok Profile Photo', 'TT Profile', 200, 200, S.TikTok),
  more('pin-square', 'Pinterest', 'Pinterest Square Pin', 'Pin Square', 1000, 1000, S.Pinterest, undefined, undefined, FMT_PINTEREST),
  more('pin-long', 'Pinterest', 'Pinterest Long Pin', 'Pin Long', 1000, 2100, S.Pinterest, undefined, undefined, FMT_PINTEREST),
  more('x-profile', 'X', 'X Profile Photo', 'X Profile', 400, 400, X_PHOTOS, undefined, CHECKED_ON),
  more('li-square', 'LinkedIn', 'LinkedIn Square Post', 'LI Square', 1200, 1200, S.LinkedIn),
  more('li-company', 'LinkedIn', 'LinkedIn Company Cover', 'LI Company', 1128, 191, S.LinkedIn),
  more('li-profile', 'LinkedIn', 'LinkedIn Profile Photo', 'LI Profile', 400, 400, S.LinkedIn),
  more('wa-profile', 'WhatsApp', 'WhatsApp Profile Photo', 'WA Profile', 500, 500, S.WhatsApp),
  more('dc-icon', 'Discord', 'Discord Server Icon', 'Discord Icon', 512, 512, S.Chat),
  more('dc-banner', 'Discord', 'Discord Server Banner', 'Discord Banner', 960, 540, DISCORD_BANNER, undefined, CHECKED_ON),
  more('twitch-banner', 'Twitch', 'Twitch Profile Banner', 'Twitch Banner', 1200, 480, TWITCH_SETUP, undefined, CHECKED_ON),
  more('twitch-offline', 'Twitch', 'Twitch Offline Screen', 'Twitch Offline', 1920, 1080, S.Twitch),
  more('amazon', 'Amazon', 'Amazon Main Image', 'Amazon', 2000, 2000, AMAZON_IMG, undefined, CHECKED_ON, FMT_AMAZON),
  more('etsy', 'Etsy', 'Etsy Listing Photo', 'Etsy', 2700, 2025, ETSY_IMG, 1024, CHECKED_ON, FMT_ETSY),
  more('etsy-icon', 'Etsy', 'Etsy Shop Logo', 'Etsy Icon', 500, 500, ETSY_IMG, undefined, CHECKED_ON, FMT_ETSY),
  more('etsy-banner', 'Etsy', 'Etsy Shop Banner', 'Etsy Banner', 1600, 400, ETSY_IMG, undefined, CHECKED_ON, FMT_ETSY),
  more('ebay', 'eBay', 'eBay Listing Photo', 'eBay', 1600, 1600, EBAY_PHOTOS, undefined, CHECKED_ON),
  more('shopify', 'Shopify', 'Shopify Product Image', 'Shopify', 2048, 2048, SHOPIFY_MEDIA, undefined, CHECKED_ON),
  more('poshmark', 'Poshmark', 'Poshmark Listing Photo', 'Poshmark', 1200, 1200, S.Poshmark),
  more('depop', 'Depop', 'Depop Listing Photo', 'Depop', 1280, 1280, S.Depop),
  more('mercari', 'Mercari', 'Mercari Listing Photo', 'Mercari', 1200, 1200, S.Mercari),
  more('walmart', 'Walmart', 'Walmart Item Image', 'Walmart', 2200, 2200, WALMART_IMG, 5120, CHECKED_ON, FMT_WALMART),
  more('print-5x7', 'Print', 'Print 5×7 in', 'Print 5×7', 2100, 1500, S.Print),
  more('print-a4', 'Print', 'Print A4', 'Print A4', 3508, 2480, S.Print),
  more('print-a5', 'Print', 'Print A5', 'Print A5', 2480, 1748, S.Print),
  more('passport-us', 'ID & passport', 'US Passport Photo 2×2 in', 'US Passport', 600, 600, S.Print),
  more('iphone-wallpaper', 'Screens', 'iPhone Wallpaper', 'iPhone Wall', 1170, 2532, S.Screens),
  more('android-wallpaper', 'Screens', 'Android Wallpaper', 'Android Wall', 1080, 2400, S.Screens),
  more('desktop-4k', 'Screens', 'Desktop 4K', '4K', 3840, 2160, S.Screens),
  more('app-icon', 'Screens', 'App Icon', 'App Icon', 1024, 1024, S.Screens),
];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Library sizes someone has compared with an official help page, by preset id. Every other library
 * size stays "Not yet compared". Add an entry only after reading the page (docs/DECISIONS.md).
 */
const LIBRARY_CHECKS: Record<string, Pick<SizePreset, 'source' | 'checked' | 'formatNote' | 'maxKB'>> = {
  'etsy-square-listing-photo': { source: ETSY_IMG, checked: CHECKED_ON, formatNote: FMT_ETSY },
  'etsy-portrait-listing-photo': { source: ETSY_IMG, checked: CHECKED_ON, formatNote: FMT_ETSY },
  'etsy-mini-banner': { source: ETSY_IMG, checked: CHECKED_ON, formatNote: FMT_ETSY },
  'etsy-order-receipt-banner': { source: ETSY_IMG, checked: CHECKED_ON, formatNote: FMT_ETSY },
  // Twitch's page gives file types for the profile picture but no pixel size, so this one stays unchecked.
  'twitch-profile-photo': { source: TWITCH_SETUP, formatNote: FMT_TWITCH },
  'google-play-app-icon': { source: PLAY_ASSETS, checked: CHECKED_ON, formatNote: FMT_PLAY_ICON, maxKB: 1024 },
  'google-play-phone-screenshot': { source: PLAY_ASSETS, checked: CHECKED_ON, formatNote: FMT_PLAY_SHOT },
};

/** Sizes from the destination library (`sizeLibrary.ts`). Unmarked unless `LIBRARY_CHECKS` lists them. */
const LIBRARY_SIZES: SizePreset[] = LIBRARY.flatMap((c) =>
  c.groups.flatMap((g) =>
    g.sizes.map(([item, width, height]) => {
      const id = `${slug(g.group)}-${slug(item)}`;
      return {
        id,
        group: g.group,
        name: item.toLowerCase().includes(g.group.toLowerCase()) ? item : `${g.group} ${item}`,
        short: item,
        width,
        height,
        source: g.help,
        ...LIBRARY_CHECKS[id],
      };
    }),
  ),
);

/** Every size the picker can show. */
export const ALL_SIZES: SizePreset[] = [...SIZE_PRESETS, ...MORE_SIZES, ...LIBRARY_SIZES];

/** A set of destinations in the picker, for example Social or Shops & marketplaces. */
export type SizeCategory = { id: string; label: string; groups: SizeGroup[] };
export const SIZE_CATEGORIES: SizeCategory[] = [
  { id: 'popular', label: 'Popular', groups: ['Popular'] },
  ...LIBRARY.map((c) => ({ id: c.id, label: c.label, groups: c.groups.map((g) => g.group) })),
];

/** Every destination in picker order, starting with the quick-pick row. */
export const SIZE_GROUPS: SizeGroup[] = SIZE_CATEGORIES.flatMap((c) => c.groups);

export function sizesIn(group: SizeGroup): SizePreset[] {
  return group === 'Popular' ? SIZE_PRESETS.filter((p) => p.popular) : ALL_SIZES.filter((p) => p.group === group);
}

/** The platforms offered first under "Fit to". Every other destination is behind "More". */
export const MAIN_PLATFORMS: { group: SizeGroup; label: string }[] = [
  { group: 'Facebook', label: 'Facebook' },
  { group: 'Instagram', label: 'Instagram' },
  { group: 'X', label: 'X (Twitter)' },
  { group: 'Snapchat', label: 'Snapchat' },
  { group: 'Pinterest', label: 'Pinterest' },
  { group: 'TikTok', label: 'TikTok' },
  { group: 'Threads', label: 'Threads' },
  { group: 'YouTube', label: 'YouTube' },
];

/** The destinations behind "More", by category. Popular is not a platform and is left out. */
export const OTHER_PLATFORMS: SizeCategory[] = SIZE_CATEGORIES.filter((c) => c.id !== 'popular')
  .map((c) => ({ ...c, groups: c.groups.filter((g) => !MAIN_PLATFORMS.some((m) => m.group === g)) }))
  .filter((c) => c.groups.length > 0);

/** The category a destination sits in, or null if none lists it. */
export function categoryOf(group: SizeGroup): SizeCategory | null {
  return SIZE_CATEGORIES.find((c) => c.groups.includes(group)) ?? null;
}

const ALIASES: Record<string, readonly string[]> = Object.fromEntries(
  LIBRARY.flatMap((c) => c.groups.map((g) => [g.group, g.also ?? []] as const)),
);

/** Width over height in lowest terms ("4:5"), or a decimal ("1.91:1") when the ratio isn't a small whole one. */
export function ratioLabel(width: number, height: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const d = gcd(width, height);
  const [a, b] = [width / d, height / d];
  if (a <= 21 && b <= 21) return `${a}:${b}`;
  const r = width / height;
  return r >= 1 ? `${(Math.round(r * 100) / 100).toString()}:1` : `1:${(Math.round((1 / r) * 100) / 100).toString()}`;
}

const normalize = (t: string) => t.toLowerCase().replace(/[×x*]/g, 'x').replace(/[^a-z0-9:.x ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Finds sizes by what a person types: a destination ("insta story"), a format ("thumbnail"),
 * pixels ("1080x1350" or "1080 × 1350") or a ratio ("9:16"). Every word must match somewhere;
 * name matches rank before destination, alias, size and ratio matches.
 */
export function searchSizes(query: string, limit = 60): SizePreset[] {
  const q = normalize(query);
  if (!q) return [];
  const dims = /^(\d{2,5}) ?x ?(\d{2,5})$/.exec(q);
  const tokens = q.split(' ');
  const scored: { p: SizePreset; score: number }[] = [];
  for (const p of ALL_SIZES) {
    const name = normalize(p.name);
    const group = normalize(p.group);
    const also = (ALIASES[p.group] ?? []).map(normalize).join(' ');
    const size = `${p.width}x${p.height}`;
    const ratio = ratioLabel(p.width, p.height);
    if (dims) {
      if (size === `${dims[1]}x${dims[2]}`) scored.push({ p, score: p.popular ? 1 : 2 });
      continue;
    }
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      if (name.startsWith(t) || name.includes(` ${t}`)) score += 3;
      else if (group.startsWith(t) || group.includes(` ${t}`)) score += 3;
      else if (also.split(' ').some((w) => w.startsWith(t))) score += 2;
      else if (name.includes(t) || group.includes(t) || also.includes(t)) score += 1;
      else if (size.includes(t) || ratio === t) score += 1;
      else {
        ok = false;
        break;
      }
    }
    if (ok) scored.push({ p, score: score + (p.popular ? 1 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.p);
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
