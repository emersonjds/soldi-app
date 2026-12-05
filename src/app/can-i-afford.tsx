import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { PurchaseSimulator } from "@/widgets/purchase-simulator/ui";

export default function CanIAffordScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <PurchaseSimulator />;
}
