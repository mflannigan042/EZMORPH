import { LegalPage } from '@/components/legal';
import { PageHead } from '@/components/PageHead';
import { TERMS } from '@/content/legal';

/** Public page (no sign-in needed): linked from the app, the app stores and Stripe. */
export default function TermsPage() {
  return (
    <>
      <PageHead path="/terms" />
      <LegalPage title="Terms of Service" blocks={TERMS} />
    </>
  );
}
