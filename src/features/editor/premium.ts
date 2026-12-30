/**
 * What Free leaves out besides the AI tools: some filters and themed borders. Locked ones carry the star and padlock and
 * can still be tried by pointing at them; choosing one opens the message about plans. A project that already uses one
 * still opens and saves as it is, so nothing here may be checked when a picture is drawn or exported.
 * Pure, so it can be tested.
 */
import { TIERS, priceOf } from '../../constants/plans.ts';
import { ART_FRAMES } from '../art/artFrames.ts';
import { GARLAND } from '../art/artIds.ts';
import { LOOKS } from './looks.ts';
import { THEMED_FRAMES } from './themedFrames.ts';
import { PREMIUM_FEATURES } from './tools.ts';

/** The filters on Free. Every family has at least one. */
const FREE_LOOKS: readonly string[] = [
  'original',
  'bright-pop',
  'golden-sun',
  'clean-air',
  'blue-chill',
  'black-white',
  'old-photo',
  'dream-glow',
  'drama',
  'pencil-sketch',
  'deep-dive',
];

/** The themed borders on Free. Every line border is free too. */
const FREE_THEMED: readonly string[] = ['rustic-planks', 'taped-photo', 'hearts', 'leaves', 'polka', 'stars', 'snow', 'confetti'];

const PREMIUM_LOOKS = new Set(LOOKS.map((l) => l.id).filter((id) => !FREE_LOOKS.includes(id)));
const PREMIUM_BORDERS = new Set([GARLAND.id, ...ART_FRAMES.map((f) => f.id), ...THEMED_FRAMES.map((f) => f.id)].filter((id) => !FREE_THEMED.includes(id)));

export const isPremiumLook = (id: string): boolean => PREMIUM_LOOKS.has(id);
export const isPremiumBorder = (id: string): boolean => PREMIUM_BORDERS.has(id);

/** What was pressed: a paid tool, or a locked filter or border. */
export type PremiumItem = 'upscale' | 'ai' | 'filter' | 'border';

/** The words of the message a Free account sees after pressing something locked. */
export function premiumMessage(item: PremiumItem): { title: string; body: string } {
  const from = `from ${priceOf('pro')} a month`;
  const looks = `all ${PREMIUM_LOOKS.size + FREE_LOOKS.length - 1} filters, all ${PREMIUM_BORDERS.size + FREE_THEMED.length} themed borders`;
  const batch = `batches of up to ${TIERS.pro.batchPhotos} photos`;
  if (item === 'filter' || item === 'border') {
    return {
      title: `This ${item} needs a paid plan`,
      body: `Paid plans have ${looks}, ${batch} and the AI tools, ${from}. The ${item}s without a star are free.`,
    };
  }
  return {
    title: item === 'upscale' ? 'Upscale needs a paid plan' : 'AI edits need a paid plan',
    body: `${PREMIUM_FEATURES} come with every paid plan, ${from}, along with ${looks} and ${batch}.`,
  };
}
