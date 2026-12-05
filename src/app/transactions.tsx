import { Redirect, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { TransactionList } from "@/widgets/transaction-list/ui";

type Param = string | string[] | undefined;

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const calendarDayOf = (param: Param) => {
  if (typeof param !== "string" || !DAY_SHAPE.test(param)) return undefined;
  const [year, month, day] = param.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().startsWith(param) ? param : undefined;
};

const uuidOf = (param: Param) => (typeof param === "string" && UUID_SHAPE.test(param) ? param : undefined);

export default function TransactionsScreen() {
  const { day, categoryId } = useLocalSearchParams();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <TransactionList day={calendarDayOf(day)} categoryId={uuidOf(categoryId)} />;
}
