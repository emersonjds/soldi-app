import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { AccountScreen } from "@/widgets/account/ui";

export default function AccountRoute() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <AccountScreen />;
}
