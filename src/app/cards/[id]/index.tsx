import { Redirect, useLocalSearchParams } from "expo-router";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { useLockStore } from "@/entities/session/lock";
import { CardFatura } from "@/widgets/card-fatura/ui";

const MONTH_SHAPE = /^\d{4}-(0[1-9]|1[0-2])$/;

export default function FaturaScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month?: string }>();
  const selectedMonth = useSelectedMonth((state) => state.month);
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <CardFatura cardId={id} month={month && MONTH_SHAPE.test(month) ? month : selectedMonth} />;
}
