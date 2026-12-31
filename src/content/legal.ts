import { GOVERNING_STATE, OWNER_NAME, SUPPORT_EMAIL } from '@/constants/legal';
import { TIERS, priceOf } from '@/constants/plans';

/**
 * Text of the Terms of Service, Privacy Policy and Support pages.
 * Plain language, written for EZMorph's actual setup: Firebase sign-in and
 * database, Stripe (Managed Payments) on the web, Apple and Google in-app
 * purchases on phones, and Gemini and Vertex AI on Google Cloud for AI edits
 * (functions/src/ai.ts and upscale.ts, billed to the Firebase project). The "does not
 * use them to train" line is Google Cloud's Training Restriction (Service Specific
 * Terms, read 27 December 2026); it would not hold for a free AI Studio key.
 * Keep it in step with the product when any of those change, and have it
 * reviewed by a lawyer before launch.
 */

export type LegalBlock = { heading?: string; paragraphs?: string[]; bullets?: string[] };

export const TERMS: LegalBlock[] = [
  {
    paragraphs: [
      `These Terms of Service ("Terms") are an agreement between you and ${OWNER_NAME}, who operates EZMorph ("EZMorph", "we", "us"). They cover the EZMorph app for Android, the EZMorph app for iPhone once it is available, and the EZMorph website (together, the "Service"). By creating an account or using the Service, you agree to these Terms and to our Privacy Policy. If you don't agree, please don't use the Service.`,
    ],
  },
  {
    heading: '1. Who can use EZMorph',
    paragraphs: [
      'You must be at least 18 years old to use EZMorph. You are responsible for keeping your sign-in details safe and for activity on your account.',
    ],
  },
  {
    heading: '2. Plans and prices',
    paragraphs: [
      'EZMorph has a Free plan and two paid plans, Pro and Max. A paid plan is billed monthly or yearly, as you choose. Current US prices:',
    ],
    bullets: [
      `Free: ${priceOf('free')}. Core editing, some of the filters and themed borders, and batches of up to ${TIERS.free.batchPhotos} photos. No AI tools.`,
      `Pro: ${priceOf('pro')} per month or ${priceOf('pro', 'yearly')} per year. The AI tools with ${TIERS.pro.aiEditsPerMonth} AI edits a month, every filter and border, and batches of up to ${TIERS.pro.batchPhotos} photos.`,
      `Max: ${priceOf('max')} per month or ${priceOf('max', 'yearly')} per year. Everything in Pro, with ${TIERS.max.aiEditsPerMonth} AI edits a month.`,
    ],
  },
  {
    paragraphs: [
      'There is no free trial. Sales tax may be added where it applies. Paid plans renew automatically, every month on a monthly plan and every year on a yearly plan, at the price shown when you subscribed, until you cancel. You are charged for the whole month or year when you subscribe and on each renewal date.',
      'To move between paid plans, use Change plan or card in Settings (website) or the plans screen in the app (Android). The store or payment processor works out any change in what you owe. If you cancel, you go back to Free when the period you paid for ends.',
      'We may change what each plan includes, or its price, for future billing periods. If you already have a plan, you pay a higher price only if you agree to it. We will tell you before a change affects your renewal, and you can cancel before it takes effect.',
    ],
  },
  {
    heading: '3. Where you pay, canceling and refunds',
    bullets: [
      'For now we sell paid plans only to customers in the United States. If the billing address of a website purchase is in another country, we cancel the plan and refund the full amount.',
      'Website purchases are processed by Stripe through Link, which acts as the reseller (merchant of record) of your purchase. Cancel anytime in EZMorph under Settings, then Cancel plan. Your receipt also has a link for managing the purchase.',
      'iPhone purchases are made through Apple, and Android purchases through Google Play. Cancel in your Apple ID or Google Play subscription settings.',
      'When you cancel, your plan stays on until the end of the period you already paid for, then your account moves to Free. Payments are non-refundable except where the law requires otherwise or as the store or reseller that processed your payment allows under its own refund policy. To ask about a refund for a website purchase, email us or use the link on your receipt. Refunds for App Store and Google Play purchases are handled by Apple and Google.',
      'Deleting your EZMorph account ends a website plan right away, and the time left is not automatically refunded. To keep your plan until the end of the period you paid for, cancel it instead. Deleting does not cancel App Store or Google Play subscriptions; cancel those in your store settings.',
    ],
  },
  {
    heading: '4. AI edits',
    paragraphs: [
      `The AI tools (such as AI Expand, background removal, background swap, object removal and enlarging a photo) are part of the paid plans and are not available on Free. Each paid plan has an allowance of AI edits for each calendar month (${TIERS.pro.aiEditsPerMonth} on Pro, ${TIERS.max.aiEditsPerMonth} on Max), also when you pay yearly. To prevent misuse we also limit how many can run at the same moment. Unused edits don’t carry over, and an edit that fails isn’t counted. AI results are generated automatically and may be inaccurate, unexpected or imperfect; review them before you share them. AI edits are processed by Google’s Gemini and Vertex AI services, which may block or review requests that break Google’s usage rules. If an AI result is offensive, harmful or wrong, you can report it in the app from the AI tab; a report is text only and never includes your photo.`,
    ],
  },
  {
    heading: '5. Your photos and content',
    paragraphs: [
      'Your photos and the images you create stay yours. You give us permission to process your content only as needed to run the Service for you, for example to apply an AI edit you request. We don’t claim ownership of your content and we don’t sell it.',
      'You must have the rights to the photos you edit. You agree not to use EZMorph to:',
    ],
    bullets: [
      'create or share anything illegal, including any sexual content involving minors;',
      'create sexual or intimate images of a real person, or images meant to deceive, harass, impersonate or defame someone, without that person’s consent;',
      'infringe anyone’s copyright, trademark, privacy or publicity rights;',
      'break, overload, reverse engineer or get around the limits or security of the Service, or resell it.',
    ],
  },
  {
    heading: '6. Our app',
    paragraphs: [
      'EZMorph, its name, logo, design and software belong to us. We give you a personal, non-transferable right to use the Service while your account is in good standing. We may update, change or stop features over time.',
      'We may suspend or close accounts that break these Terms or put others at risk. You can stop using EZMorph and delete your account at any time.',
    ],
  },
  {
    heading: '7. Disclaimers',
    paragraphs: [
      'The Service is provided "as is" and "as available". To the fullest extent the law allows, we make no warranties, express or implied, including that the Service will be uninterrupted, error-free or fit for a particular purpose. Keep your own copies of photos that matter to you.',
    ],
  },
  {
    heading: '8. Limitation of liability',
    paragraphs: [
      'To the fullest extent the law allows, we are not liable for indirect, incidental, special, consequential or punitive damages, or for lost data, profits or goodwill. Our total liability for any claim about the Service is limited to the greater of the amount you paid us in the 12 months before the claim or $50. Some places don’t allow these limits, so they may not fully apply to you.',
    ],
  },
  {
    heading: '9. Apple App Store',
    paragraphs: [
      'If you downloaded EZMorph from the Apple App Store, these Terms are between you and us, not Apple. Apple has no obligation to provide maintenance or support for the app and is not responsible for claims about it. Apple and its subsidiaries are third-party beneficiaries of these Terms and may enforce them. You also agree to Apple’s standard Licensed Application End User License Agreement where it applies.',
    ],
  },
  {
    heading: '10. Governing law',
    paragraphs: [
      `These Terms are governed by the laws of the State of ${GOVERNING_STATE} and applicable US federal law. Any dispute will be handled in the state or federal courts located in ${GOVERNING_STATE}, unless the law where you live gives you the right to bring it elsewhere. Before filing a claim, please email us so we can try to resolve it informally.`,
    ],
  },
  {
    heading: '11. Changes to these Terms',
    paragraphs: [
      'We may update these Terms. If a change is significant, we will tell you in the app or by email before it takes effect. Continuing to use EZMorph after that means you accept the updated Terms.',
    ],
  },
  {
    heading: '12. Contact',
    paragraphs: [`Questions about these Terms: ${SUPPORT_EMAIL}`],
  },
];

export const PRIVACY: LegalBlock[] = [
  {
    paragraphs: [
      `This Privacy Policy explains what information EZMorph collects, how we use it and the choices you have. EZMorph is operated by ${OWNER_NAME} in the United States. Questions: ${SUPPORT_EMAIL}.`,
      'The short version: your photos are edited on your device. They are only sent off your device when you use an AI tool, and then only to create that edit. We don’t sell your information and we don’t use advertising trackers.',
    ],
  },
  {
    heading: 'Information we collect',
    bullets: [
      'Account details: your name, email address or phone number, and the sign-in method you use (Google, email or phone, and Apple once the iPhone app is available). Sign-in is handled by Google Firebase Authentication. If you sign in with a phone number, Google sends you a verification code by text message, and your carrier’s rates may apply.',
      'Purchase details: your plan, its status and renewal dates, and a customer reference from the company that processed your payment. We never see or store your full card number.',
      'Agreements: that you confirmed you are 18 or older and agreed to the Terms, and, when you buy a paid plan, the plan, price and renewal terms you agreed to, each with its date. We also keep a record of the emails we send you about your plan.',
      'AI edit usage: how many AI edits you have used each month, so we can apply your allowance.',
      'AI result reports: if you report an AI result in the app, we keep the tool, the reason you chose, your short note and your account ID so we can review it. A report never includes your photo.',
      'Photos sent for AI edits: when you use an AI tool, the photo and your instructions are sent to our server and to Google (Gemini models, or Google Cloud’s Vertex AI when you enlarge a photo) to create the result.',
      'Crash and error reports: when the app hits an error, it sends the error details, the app version, your device or browser type and a random account ID to our error-reporting provider, so we can fix the problem. A report never includes your photos, email address or phone number.',
      'Usage statistics, only if you allow them: anonymous counts of actions, such as an export finishing or an AI edit succeeding, with the tool, the size preset, the file format, the app version and your platform. They use a random ID that is not linked to your account, and never include photos, names or contact details. We turn off location lookup from your IP address. You can allow or stop them anytime in Settings; if you say no, nothing is sent.',
      'Technical information: basic device, browser and network information (such as IP address) that our providers use to keep sign-in and payments secure and to prevent abuse. On the website, when you use an AI tool, Google reCAPTCHA checks that the request comes from a real person using our site. For that it collects information about your browser and device and how you use the page, and may set a cookie. It never receives your photo from us, and is covered by Google’s own Privacy Policy and Terms of Service.',
    ],
  },
  {
    heading: 'Your photos',
    paragraphs: [
      'Ordinary editing (sizing, borders, filters, text) happens entirely on your device; those photos are not uploaded to us. Projects you keep in the app (your photo and its edit settings) are saved only on that device, in the app or your browser; they are removed when you delete them, delete your account on that device, or remove the app or its browser data. Photos you send for an AI edit are used only to produce that edit, and we do not store them after the result is returned to you. Google Cloud processes them on our behalf, using its Gemini models or, when you enlarge a photo, its Vertex AI service. Google Cloud’s terms say Google does not use them to train its AI models without our permission, and we have not given it. Google may keep the photo, your instructions and the result for a limited time to detect misuse and meet legal requirements. We never sell your photos or use them for advertising.',
    ],
  },
  {
    heading: 'How we use information',
    bullets: [
      'to create and secure your account and let you sign in;',
      'to provide your plan, process purchases, and apply your AI edit allowance and limits;',
      'to answer your support requests;',
      'to find and fix errors, and, only if you allow it, to understand which features get used;',
      'to prevent fraud and abuse, and to meet legal and tax obligations.',
    ],
  },
  {
    heading: 'Who we share it with',
    paragraphs: [
      'We share information only with service providers that run parts of EZMorph for us, and only what they need:',
    ],
    bullets: [
      'Google (Firebase and Google Cloud): sign-in, database, hosting, server functions, Gemini models and Vertex AI for AI edits, and reCAPTCHA to protect the AI tools on the website from abuse.',
      'Stripe and Link: payment processing for website purchases. Link resells website purchases as merchant of record and handles their sales tax, receipts and payment support.',
      'Resend: sends the emails about your plan, so it receives your email address and what the email says.',
      'Apple and Google Play: in-app purchases on iPhone and Android, and RevenueCat, which tells the app which plan you have.',
      'Sentry (Functional Software, Inc.): crash and error reports.',
      'PostHog (its US cloud, in the United States): usage statistics, only if you allow them.',
    ],
  },
  {
    paragraphs: [
      'We may also disclose information if the law requires it, to protect people’s safety or our rights, or as part of a sale or transfer of the business (in which case this policy would still apply to your information). We do not sell or "share" personal information for targeted advertising.',
    ],
  },
  {
    heading: 'How long we keep it',
    paragraphs: [
      'We keep crash reports and usage statistics only as long as we need them to fix problems and see how the app is used; they hold no account details beyond a random ID. We keep your account information while your account is open. When you delete your account, we delete your account, plan, usage and report records from our systems within 30 days. Payment processors and app stores keep their own transaction records as the law requires, and the customer record we have with Stripe keeps your old account ID so we can answer billing questions. We keep the record of your agreement to a paid plan, and of the emails we sent you about it, for at least three years, or one year after the plan ends if that is longer, even if you delete your account. Server logs and crash reports already made hold your old account ID until they expire.',
    ],
  },
  {
    heading: 'Your choices and rights',
    bullets: [
      'Delete your account anytime: in the app under Settings, then Delete account, or on the website at /delete-account.',
      `Ask for a copy of your information, or to correct or delete it, by emailing ${SUPPORT_EMAIL}. We reply within 30 days. Depending on your state, you may have additional rights, and you can appeal a decision by replying to our answer.`,
      'We won’t treat you differently for using these rights.',
    ],
  },
  {
    heading: 'Children',
    paragraphs: [
      `EZMorph is for people aged 18 and older, and we don’t knowingly collect information from anyone younger. If you believe someone under 18 has an account, email ${SUPPORT_EMAIL} and we will look into it and delete it.`,
    ],
  },
  {
    heading: 'Security',
    paragraphs: [
      'Information is encrypted in transit, and access to our systems is limited to what is needed to run EZMorph. No system is perfectly secure, but we work to protect your information and will notify you if a breach affects you as the law requires.',
    ],
  },
  {
    heading: 'Changes',
    paragraphs: [
      'If we change this policy in a significant way, we will tell you in the app or by email before the change takes effect.',
    ],
  },
  {
    heading: 'Contact',
    paragraphs: [`${OWNER_NAME}, EZMorph: ${SUPPORT_EMAIL}`],
  },
];

export const SUPPORT: LegalBlock[] = [
  {
    paragraphs: [`Need help? Email ${SUPPORT_EMAIL} and we’ll get back to you, usually within two business days.`],
  },
  {
    heading: 'How do I cancel?',
    bullets: [
      'Website: open EZMorph, go to Settings, then Cancel plan.',
      'iPhone: Settings app, tap your name, then Subscriptions, then EZMorph.',
      'Android: Google Play Store, tap your profile, then Payments & subscriptions, then Subscriptions.',
    ],
    paragraphs: ['Your plan stays on until the end of the period you paid for, then your account moves to Free.'],
  },
  {
    heading: 'What is on each plan?',
    paragraphs: [
      `Free (${priceOf('free')}): core editing, some of the filters and themed borders, and batches of up to ${TIERS.free.batchPhotos} photos. Pro (${priceOf('pro')} a month or ${priceOf('pro', 'yearly')} a year): the AI tools with ${TIERS.pro.aiEditsPerMonth} AI edits a month, every filter and border, and batches of up to ${TIERS.pro.batchPhotos} photos. Max (${priceOf('max')} a month or ${priceOf('max', 'yearly')} a year): everything in Pro with ${TIERS.max.aiEditsPerMonth} AI edits a month. There is no free trial. In the app, open Settings, then See paid plans.`,
    ],
  },
  {
    heading: 'How do I change my plan?',
    paragraphs: [
      'Website: Settings, then Change plan or card. Android: open the plans screen to move between Pro and Max. To move between monthly and yearly on Android, cancel in Google Play and choose again when your plan ends. Changes follow the store’s or Stripe’s billing rules.',
    ],
  },
  {
    heading: 'I paid but my plan isn’t on',
    paragraphs: [
      'Make sure you’re signed in with the same account you paid with. On iPhone or Android, tap Restore purchases on the plans screen. On the website, reload the page; it can take a few seconds after checkout. Still stuck? Email us your account email and receipt.',
    ],
  },
  {
    heading: 'Can I get a refund?',
    paragraphs: [
      'Website purchases: email us or use the link on your receipt. Link may approve a refund under its own policy. App Store and Google Play purchases: refunds are handled by Apple (reportaproblem.apple.com) and Google Play.',
    ],
  },
  {
    heading: 'How do I delete my account?',
    paragraphs: [
      'In the app, go to Settings, then Delete account. On the web, open /delete-account and sign in. Deleting ends a website plan right away, and the time left is not automatically refunded; to keep it until then, use Cancel plan instead. App Store and Google Play subscriptions must be canceled in your store settings.',
    ],
  },
];
