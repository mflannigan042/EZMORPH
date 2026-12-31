import { Redirect } from 'expo-router';

import { readWantedPlan } from '@/lib/billing/wantedPlan';
import { useSession } from '@/lib/session';

/** Sends each user to the first step they haven't finished. */
export default function Index() {
  const { hasOnboarded, user, agreed, isPaid } = useSession();
  if (user && !agreed) return <Redirect href="/agree" />;
  // Someone who picked a paid plan in onboarding goes on to it once they are signed in.
  if (user) return <Redirect href={!isPaid && readWantedPlan() ? '/paywall' : '/home'} />;
  return <Redirect href={hasOnboarded ? '/sign-in' : '/onboarding'} />;
}
