import { GOVERNING_STATE, OWNER_NAME, SUPPORT_EMAIL } from '@/constants/legal';

/**
 * Text of the Terms of Service, Privacy Policy and Support pages.
 * Plain language, written for EZMorph's actual setup: Firebase sign-in and
 * database, Stripe (Managed Payments) on the web, Apple and Google in-app
 * purchases on phones, and Google's Gemini API (called with an API key from
 * functions/src/ai.ts, not Vertex AI) for AI edits. The "does not use them to
 * improve its products" line holds only while that key's Google Cloud project
 * has Cloud Billing on (Gemini API Additional Terms, paid services). Enlarging photos
 * goes to Vertex AI (functions/src/upscale.ts); the text makes no "not used to improve
 * products" claim for it, because that has not been checked against Vertex AI's terms.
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
      'You must be at least 13 years old to use EZMorph. If you are under 18, you may use EZMorph only with the permission of a parent or legal guardian, and they must make any purchase. You are responsible for keeping your sign-in details safe and for activity on your account.',
    ],
  },
  {
    heading: '2. EZMorph Pro, prices and free trial',
    paragraphs: [
      'EZMorph requires a paid plan ("Pro"). Current US prices:',
    ],
    bullets: [
      'Monthly: $9.99 per month. New subscribers get a 3-day free trial first.',
      'Yearly: $80 per year.',
      'Lifetime: $150, paid once.',
    ],
  },
  {
    paragraphs: [
      'Sales tax may be added where it applies. Monthly and Yearly plans renew automatically at the end of each billing period, at the price shown when you subscribed, until you cancel. If you start a free trial and don’t cancel before it ends, your Monthly plan starts and you are charged automatically. The free trial is offered once per customer.',
      '"Lifetime" means access to Pro for as long as EZMorph offers the Service, not for any person’s lifetime. If we ever shut EZMorph down, we will give at least 30 days’ notice in the app.',
      'We may change prices for future billing periods. We will tell you before a price change affects your renewal, and you can cancel before it takes effect.',
    ],
  },
  {
    heading: '3. Where you pay, canceling and refunds',
    bullets: [
      'Website purchases are processed by Stripe through Link, which acts as the reseller (merchant of record) of your purchase. Cancel anytime in EZMorph under Settings, then Manage subscription. Your receipt also has a link for managing the purchase.',
      'iPhone purchases are made through Apple, and Android purchases through Google Play. Cancel in your Apple ID or Google Play subscription settings.',
      'When you cancel, Pro stays on until the end of the period you already paid for. Payments are non-refundable except where the law requires otherwise or as the store or reseller that processed your payment allows under its own refund policy. To ask about a refund for a website purchase, email us or use the link on your receipt. Refunds for App Store and Google Play purchases are handled by Apple and Google.',
      'Deleting your EZMorph account cancels website subscriptions. It does not cancel App Store or Google Play subscriptions; cancel those in your store settings.',
    ],
  },
  {
    heading: '4. AI edits',
    paragraphs: [
      'Pro includes a monthly allowance of AI edits (such as AI Expand, background removal, background swap, object removal and enlarging a photo): 60 per month on Monthly and Yearly, 30 per month on Lifetime, and 5 during the free trial. Unused edits don’t carry over. AI results are generated automatically and may be inaccurate, unexpected or imperfect; review them before you share them. AI edits are processed by Google’s Gemini and Vertex AI services, which may block or review requests that break Google’s usage rules. If an AI result is offensive, harmful or wrong, you can report it in the app from the AI tab; a report is text only and never includes your photo.',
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
      'AI edit usage: how many AI edits you have used each month, so we can apply your allowance.',
      'AI result reports: if you report an AI result in the app, we keep the tool, the reason you chose, your short note and your account ID so we can review it. A report never includes your photo.',
      'Photos sent for AI edits: when you use an AI tool, the photo and your instructions are sent to our server and to Google (Gemini models, or Google Cloud’s Vertex AI when you enlarge a photo) to create the result.',
      'Crash and error reports: when the app hits an error, it sends the error details, the app version, your device or browser type and a random account ID to our error-reporting provider, so we can fix the problem. A report never includes your photos, email address or phone number.',
      'Usage statistics, only if you allow them: anonymous counts of actions, such as an export finishing or an AI edit succeeding, with the tool, the size preset, the file format, the app version and your platform. They use a random ID that is not linked to your account, and never include photos, names or contact details. We turn off location lookup from your IP address. You can allow or stop them anytime in Settings; if you say no, nothing is sent.',
      'Technical information: basic device, browser and network information (such as IP address) that our providers use to keep sign-in and payments secure and to prevent abuse.',
    ],
  },
  {
    heading: 'Your photos',
    paragraphs: [
      'Ordinary editing (sizing, borders, filters, text) happens entirely on your device; those photos are not uploaded to us. Projects you keep in the app (your photo and its edit settings) are saved only on that device, in the app or your browser; they are removed when you delete them, delete your account on that device, or remove the app or its browser data. Photos you send for an AI edit are used only to produce that edit, and we do not store them after the result is returned to you. Google’s Gemini API processes them on our behalf under Google’s paid-services terms, which say Google does not use them to improve its products. Google does keep the photo, your instructions and the result for a limited time, only to detect misuse and meet legal requirements. Enlarging a photo is processed by Google Cloud’s Vertex AI instead, also on our behalf, and Google may likewise keep the photo and the result for a limited time to detect misuse and meet legal requirements. We never sell your photos or use them for advertising.',
    ],
  },
  {
    heading: 'How we use information',
    bullets: [
      'to create and secure your account and let you sign in;',
      'to provide Pro, process purchases and trials, and apply your AI edit allowance;',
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
      'Google (Firebase and Google Cloud): sign-in, database, hosting, server functions, Gemini models and Vertex AI for AI edits.',
      'Stripe and Link: payment processing for website purchases. Link resells website purchases as merchant of record and handles their sales tax, receipts and payment support.',
      'Apple and Google Play: in-app purchases on iPhone and Android, and RevenueCat, which tells the app which plan you have.',
      'Sentry (Functional Software, Inc.): crash and error reports.',
      'PostHog (its EU cloud, in Germany): usage statistics, only if you allow them.',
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
      'We keep crash reports and usage statistics only as long as we need them to fix problems and see how the app is used; they hold no account details beyond a random ID. We keep your account information while your account is open. When you delete your account, we delete your account, plan, usage and report records from our systems within 30 days. Payment processors and app stores keep their own transaction records as the law requires.',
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
      `EZMorph is not directed to children under 13, and we don’t knowingly collect information from them. If you believe a child under 13 has given us information, email ${SUPPORT_EMAIL} and we will delete it.`,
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
      'Website: open EZMorph, go to Settings, then Manage subscription.',
      'iPhone: Settings app, tap your name, then Subscriptions, then EZMorph.',
      'Android: Google Play Store, tap your profile, then Payments & subscriptions, then Subscriptions.',
    ],
    paragraphs: ['Pro stays on until the end of the period you paid for.'],
  },
  {
    heading: 'How does the free trial work?',
    paragraphs: [
      'New Monthly subscribers get 3 days free. If you cancel before the trial ends, you aren’t charged. Otherwise the $9.99 Monthly plan starts automatically.',
    ],
  },
  {
    heading: 'I paid but Pro isn’t unlocked',
    paragraphs: [
      'Make sure you’re signed in with the same account you paid with. On iPhone or Android, tap Restore purchases on the plans screen. On the website, reload the page; it can take a few seconds after checkout. Still stuck? Email us your account email and receipt.',
    ],
  },
  {
    heading: 'Can I get a refund?',
    paragraphs: [
      'Website purchases: email us or use the link on your receipt. App Store and Google Play purchases: refunds are handled by Apple (reportaproblem.apple.com) and Google Play.',
    ],
  },
  {
    heading: 'How do I delete my account?',
    paragraphs: [
      'In the app, go to Settings, then Delete account. On the web, open /delete-account and sign in. Deleting cancels website subscriptions; App Store and Google Play subscriptions must be canceled in your store settings.',
    ],
  },
];
