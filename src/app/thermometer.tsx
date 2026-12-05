import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditThermometer } from "@/features/edit-thermometer/ui";

export default function ThermometerScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <EditThermometer />;
}
