import { LegalPage } from '@/components/legal';
import { PageHead } from '@/components/PageHead';
import { PRIVACY } from '@/content/legal';

/** Public page (no sign-in needed): linked from the app, the app stores and Google sign-in. */
export default function PrivacyPage() {
  return (
    <>
      <PageHead path="/privacy" />
      <LegalPage title="Privacy Policy" blocks={PRIVACY} />
    </>
  );
}
