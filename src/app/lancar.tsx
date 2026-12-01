import { router } from "expo-router";

import { AddTransactionSheet } from "@/features/add-transaction/ui";

export default function LancarScreen() {
  return <AddTransactionSheet onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))} />;
}
