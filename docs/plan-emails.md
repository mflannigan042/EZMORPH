# Agreements, plan emails and US-only sales

What EZMorph does so that a sale and its automatic renewal are agreed to, confirmed and easy to end. The reasons are in the legal draft and its audit (outside this repository). This is not legal advice, and an attorney still has to review the final texts.

## What is saved

| What | Where | When the account is deleted |
| --- | --- | --- |
| Sign-up box: 18 or older, and the Terms (version, date) | Firestore `agreements/{uid}`, written by `signUpAgreement` | Deleted |
| Renewal box: plan, period, price, wording version, date, and the subscription it led to | `planConsents/{id}`, written by `createCheckoutSession` (web) and `recordPlanConsent` (phones) | Kept: three years, or one year after the plan ends if that is longer. Nothing deletes old ones yet |
| Plan emails sent: text and date, no email address | `planEmails/{key}` | Kept, as above |

- The sign-up box is above the sign-in buttons. An account without a saved agreement (made before the box, or after new wording) gets `/agree` before anything else. Someone who ticked is never locked out by a server problem: the app keeps the yes on the device and sends it again later, and always before a purchase.
- **Changing the words of a box:** change its version in `src/constants/agreements.ts`, add the new version to `functions/src/saleRules.ts` and deploy the server first. Tests pin the words. A new sign-up version asks everybody again.
- Raising the price for people who already have a plan is **not built**. They keep their old price, which is what the plans screen promises. Don't move anyone to a higher price until there is a way to ask for, and save, a yes to it.

## Emails

`functions/src/planEmails.ts` sends them (words in `planEmailRules.ts`): a confirmation after a purchase, one after a plan change, one when a sale is refused, and renewal reminders. The reminder job runs every day at 9 AM Central. A yearly plan gets its reminder 30 days before the last day to cancel; a monthly plan gets one a year. Every email goes out once. If one fails, Stripe or the scheduler tries again.

The email service is [Resend](https://resend.com/pricing). Its free plan allows 3,000 emails a month and 100 a day (read 31 December 2026). To turn it on:

1. Make a free account and add the domain `ezmorph.app`. Resend shows a few DNS records. Add them at Namecheap **next to** the ones that are there: Zoho's MX, SPF and DKIM records run the support mailbox and must stay as they are.
2. Create an API key that can only send, for this domain only.
3. `npx firebase-tools functions:secrets:set RESEND_API_KEY --project ezmorph-a56a4`, paste the key, and deploy the functions.

Until then set the secret to `none`; the deploy stops without a value. Test purchases then work and send nothing.

## United States only

Stripe Checkout can't hide other countries. So the plans screen says it, and when a paid sale has a billing country other than US, the webhook cancels the plan, refunds everything, gives no plan and tells the buyer. A sale without a country is let through and logged as an error. Ask Stripe support whether it can block other countries before payment for a Managed Payments account; that would save the refund.

## Real sales stay off until this is done

With a live Stripe price `createCheckoutSession` refuses to sell and logs what is missing:

- `RESEND_API_KEY` is a real key.
- `SELLER_ADDRESS` is filled in, in `functions/src/seller.ts` and `src/constants/legal.ts`. Use a private mailbox's street address. **Never a home address: this repository is public.** The address is part of the renewal box, so give that box a new version.
- `STRIPE_TERMS_BOX=on` in `functions/.env`, which adds Stripe's own Terms checkbox to Checkout. First set the Terms and Privacy addresses in Stripe (Settings, Business, Public details); Stripe refuses to open Checkout without them. **Not confirmed:** that this checkbox works together with Managed Payments. Try it in the sandbox first.

## Try it in the sandbox

1. Buy a plan with a US address: the plan turns on, `planConsents` has the record with its `subscriptionId`, and the confirmation arrives.
2. Buy one on another account with a Canadian address: the app says the purchase was canceled, and Stripe shows a full refund. This was only tested against a stand-in for Stripe.
3. Settings, Cancel plan opens Stripe's cancel page directly.
4. Change the plan: the "You are now on" email arrives.
