import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { useAdmin, useSession } from "@/entities/session/model";
import { FeatureSwitches, FeatureSwitchesSkeleton } from "@/features/switch-features/ui";

export default function MenusScreen() {
  const locked = useLockStore((state) => state.locked);
  const session = useSession();
  const admin = useAdmin();
  if (locked) return <Redirect href="/(tabs)/month" />;
  if (session.isPending) return <FeatureSwitchesSkeleton />;
  if (session.data === null) return <Redirect href="/(auth)/sign-in" />;
  if (!admin) return <Redirect href="/(tabs)/month" />;
  return <FeatureSwitches />;
}
