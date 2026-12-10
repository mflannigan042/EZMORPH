import { Redirect } from 'expo-router';

import { useSession } from '@/lib/session';

/** Sends each user to the first step they haven't finished. */
export default function Index() {
  const { hasOnboarded, user, isPro } = useSession();
  if (!hasOnboarded) return <Redirect href="/onboarding" />;
  if (!user) return <Redirect href="/sign-in" />;
  if (!isPro) return <Redirect href="/paywall" />;
  return <Redirect href="/editor" />;
}
