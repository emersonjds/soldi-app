import { Redirect, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { TransactionList } from "@/widgets/transaction-list/ui";

export default function TransactionsScreen() {
  const { day, categoryId } = useLocalSearchParams<{ day?: string; categoryId?: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <TransactionList day={day} categoryId={categoryId} />;
}
