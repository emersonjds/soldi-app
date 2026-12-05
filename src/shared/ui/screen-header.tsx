import { UserRound } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Icon } from "./icon";
import { Text } from "./text";

/** Tab screen title; the avatar shows only when there is an account action. */
export const ScreenHeader = ({ title, onAvatarPress }: { title: string; onAvatarPress?: () => void }) => (
  <View className="min-h-14 flex-row items-center justify-between px-4 py-2">
    <Text accessibilityRole="header" className="text-2xl leading-8 font-bold text-foreground">
      {title}
    </Text>
    {onAvatarPress ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Minha conta"
        onPress={onAvatarPress}
        hitSlop={2}
        className="size-10 items-center justify-center rounded-full bg-brand-soft"
      >
        <Icon as={UserRound} size={22} className="text-brand" />
      </Pressable>
    ) : null}
  </View>
);
