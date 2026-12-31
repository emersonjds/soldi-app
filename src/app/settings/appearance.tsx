import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { ChooseAppearance } from "@/features/choose-appearance/ui";

export default function AppearanceScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <ChooseAppearance />;
}
