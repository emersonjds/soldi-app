import { Redirect, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { CofrinhoMovements } from "@/widgets/cofrinho-movements/ui";

export default function CofrinhoMovementsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <CofrinhoMovements cofrinhoId={id} />;
}
