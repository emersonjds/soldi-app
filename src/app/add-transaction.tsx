import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { AddTransactionSheet } from "@/features/add-transaction/ui";

export default function AddTransactionScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <AddTransactionSheet onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))} />;
}
