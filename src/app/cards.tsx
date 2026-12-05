import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { CardList } from "@/widgets/card-list/ui";

export default function CardsScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <CardList />;
}
