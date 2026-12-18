import { LegalPage } from '@/components/legal';
import { PageHead } from '@/components/PageHead';
import { SUPPORT } from '@/content/legal';

/** Public page (no sign-in needed): the support URL for the app stores. */
export default function SupportPage() {
  return (
    <>
      <PageHead path="/support" />
      <LegalPage title="Help & Support" blocks={SUPPORT} showUpdated={false} />
    </>
  );
}
