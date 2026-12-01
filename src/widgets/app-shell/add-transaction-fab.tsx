import { Plus } from "@tamagui/lucide-icons";
import { router } from "expo-router";
import { Button } from "tamagui";

export const AddTransactionFab = () => (
  <Button
    circular
    theme="brand"
    w={56}
    h={56}
    icon={Plus}
    position="absolute"
    b={24}
    r={24}
    accessibilityLabel="Lançar"
    onPress={() => router.push("/lancar")}
  />
);
