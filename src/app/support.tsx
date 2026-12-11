import { LegalPage } from '@/components/legal';
import { SUPPORT } from '@/content/legal';

/** Public page (no sign-in needed): the support URL for the app stores. */
export default function SupportPage() {
  return <LegalPage title="Help & Support" blocks={SUPPORT} showUpdated={false} />;
}
