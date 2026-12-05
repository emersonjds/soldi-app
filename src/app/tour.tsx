import { Redirect, Stack } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { homeFor, useSession } from "@/entities/session/model";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import { WelcomeTour } from "@/features/welcome-tour/ui";

/** First run after onboarding, or a replay from Ajustes; the swipe back only works on a replay. */
export default function TourScreen() {
  const locked = useLockStore((state) => state.locked);
  const { data: session } = useSession();
  useRelockOnResume();
  if (session === null) return <Redirect href="/(auth)/sign-in" />;
  if (session && !session.onboarded) return <Redirect href={homeFor(session)} />;
  if (locked) return <BiometricLockScreen />;
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: session?.tour_seen ?? false }} />
      <WelcomeTour />
    </>
  );
}
