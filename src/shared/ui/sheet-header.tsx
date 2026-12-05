import { X } from "lucide-react-native";
import { View } from "react-native";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

/** Form-sheet header: title and the round close button; it scrolls with the sheet body. */
export const SheetHeader = ({ title, onClose }: { title: string; onClose: () => void }) => (
  <View className="flex-row items-center justify-between gap-2">
    <Text
      accessibilityRole="header"
      className="flex-1 text-headline-md font-semibold text-foreground"
      numberOfLines={2}
    >
      {title}
    </Text>
    <Button
      variant="ghost"
      size="icon"
      accessibilityLabel="Fechar"
      className="h-11 w-11 rounded-full bg-muted active:bg-accent"
      onPress={onClose}
    >
      <Icon as={X} size={20} className="text-muted-foreground" />
    </Button>
  </View>
);
