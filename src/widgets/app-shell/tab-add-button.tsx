import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { Button, View } from "tamagui";

/** Center [+] of the tab bar: never a focused tab, it only opens the Lançar sheet. */
export const TabAddButton = () => (
  <View flex={1} items="center">
    <Button
      circular
      theme="brand"
      w={56}
      h={56}
      mt={-20}
      icon={Plus}
      scaleIcon={1.4}
      accessibilityRole="button"
      accessibilityLabel="Lançar"
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push("/add-transaction");
      }}
    />
  </View>
);
