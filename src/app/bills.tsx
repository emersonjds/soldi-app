import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { BillList } from "@/widgets/bill-list/ui";

export default function BillsScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <BillList />;
}
