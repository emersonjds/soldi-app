import { Redirect, Stack, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { useSession } from "@/entities/session/model";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import { WelcomeTour } from "@/features/welcome-tour/ui";

/** First run after onboarding, or a replay from Ajustes (`?replay=1`); the swipe back only works on a replay. */
export default function TourScreen() {
  const locked = useLockStore((state) => state.locked);
  const { data: session } = useSession();
  const replay = useLocalSearchParams<{ replay?: string }>().replay === "1";
  useRelockOnResume();
  if (session === null) return <Redirect href="/(auth)/sign-in" />;
  if (locked) return <BiometricLockScreen />;
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: replay }} />
      <WelcomeTour replay={replay} />
    </>
  );
}
