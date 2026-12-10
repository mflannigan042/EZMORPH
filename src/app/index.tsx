import { Redirect } from 'expo-router';

import { useSession } from '@/lib/session';

/** Sends each user to the first step they haven't finished. */
export default function Index() {
  const { hasOnboarded, user, isPro } = useSession();
  if (user) return <Redirect href={isPro ? '/editor' : '/paywall'} />;
  return <Redirect href={hasOnboarded ? '/sign-in' : '/onboarding'} />;
}
