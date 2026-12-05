import { View } from "react-native";

import { Button } from "./button";
import { Text } from "./text";

/** Form-sheet header: title and Fechar. */
export const SheetHeader = ({ title, onClose }: { title: string; onClose: () => void }) => (
  <View className="flex-row items-center justify-between gap-2 px-4 pt-4 pb-2">
    <Text
      accessibilityRole="header"
      className="flex-1 text-xl leading-7 font-semibold text-foreground"
      numberOfLines={2}
    >
      {title}
    </Text>
    <Button variant="ghost" className="h-11 rounded-full px-3" onPress={onClose}>
      <Text className="text-sm leading-5 font-semibold text-brand">Fechar</Text>
    </Button>
  </View>
);
