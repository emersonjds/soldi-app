import { UserRound } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Icon } from "./icon";
import { LogoMark } from "./logo-mark";
import { Text } from "./text";

/** Tab screen title; the avatar shows only when there is an account action. */
export const ScreenHeader = ({ title, onAvatarPress }: { title: string; onAvatarPress?: () => void }) => (
  <View className="h-16 flex-row items-center justify-between border-b border-border bg-card px-4">
    <View className="flex-1 flex-row items-center gap-2">
      <LogoMark size={32} />
      <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-headline-sm font-bold text-foreground">
        {title}
      </Text>
    </View>
    {onAvatarPress ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Minha conta"
        onPress={onAvatarPress}
        className="size-11 items-center justify-center rounded-full"
      >
        <View className="size-8 items-center justify-center rounded-full bg-brand-soft">
          <Icon as={UserRound} size={18} className="text-brand-strong" />
        </View>
      </Pressable>
    ) : null}
  </View>
);
