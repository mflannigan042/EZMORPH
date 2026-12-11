import { LegalPage } from '@/components/legal';
import { PRIVACY } from '@/content/legal';

/** Public page (no sign-in needed): linked from the app, the app stores and Google sign-in. */
export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" blocks={PRIVACY} />;
}
