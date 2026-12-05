import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { View } from "react-native";

import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

/** Center [+] of the tab bar: never a focused tab, it only opens the Lançar sheet. */
export const TabAddButton = () => (
  <View className="flex-1 items-center justify-center">
    <Button
      size="icon"
      className="-mt-3 size-12 rounded-full bg-brand shadow-md shadow-black/20 active:bg-brand-hover"
      accessibilityLabel="Lançar"
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        router.push("/add-transaction");
      }}
    >
      <Icon as={Plus} size={24} className="text-brand-foreground" />
    </Button>
  </View>
);
