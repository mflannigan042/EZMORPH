/**
 * Who sells the paid plans, as shown in EZMorph's own emails. Keep it in step with `src/constants/legal.ts` in the app.
 * This repository is public: SELLER_ADDRESS may only ever hold a private mailbox's street address, never a home address.
 */
export const SELLER_NAME = 'Michael Flannigan';
/** Street address of the private mailbox. Empty until there is one, and real sales stay off until then (saleRules.ts). */
export const SELLER_ADDRESS = '';
export const SUPPORT_EMAIL = 'support@ezmorph.app';
export const SITE_URL = 'https://ezmorph.app';
/** Sender of plan emails. The domain has to be verified with the email service (docs/plan-emails.md). */
export const PLAN_EMAIL_FROM = 'EZMorph <plans@ezmorph.app>';

export const sellerLine = (address = SELLER_ADDRESS): string =>
  [`Sold by ${SELLER_NAME}`, 'EZMorph', address].filter(Boolean).join(', ');
