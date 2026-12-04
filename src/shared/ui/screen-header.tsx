import { UserRound } from "lucide-react-native";
import { type ColorTokens, getTokens, Text, View, XStack } from "tamagui";

/** Tab screen title; the avatar shows only when there is an account action. */
export const ScreenHeader = ({ title, onAvatarPress }: { title: string; onAvatarPress?: () => void }) => (
  <XStack items="center" justify="space-between" px={16} py={8} minH={56}>
    <Text accessibilityRole="header" fontSize={24} lineHeight={32} fontWeight="700" color="foreground">
      {title}
    </Text>
    {onAvatarPress ? (
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel="Minha conta"
        onPress={onAvatarPress}
        hitSlop={2}
        w={40}
        h={40}
        rounded="full"
        bg={"brandSoft" as ColorTokens}
        items="center"
        justify="center"
      >
        <UserRound size={22} color={getTokens().color.brand.val} />
      </View>
    ) : null}
  </XStack>
);
