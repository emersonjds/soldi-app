import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { homeFor, useSession } from "@/entities/session/model";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import { OnboardingFlow } from "@/features/onboarding/ui";

/** Unlock first, then onboarding; once the session reads onboarded (here, the web or a 409), it moves on. */
export default function OnboardingScreen() {
  const locked = useLockStore((state) => state.locked);
  const { data: session } = useSession();
  useRelockOnResume();
  if (session === null) return <Redirect href="/(auth)/sign-in" />;
  if (session?.onboarded) return <Redirect href={homeFor(session)} />;
  if (locked) return <BiometricLockScreen />;
  return <OnboardingFlow />;
}
