import type { LucideIcon } from "lucide-react-native";
import { Button, getTokens, Text, YStack } from "tamagui";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  variant?: "card-inline" | "full-screen";
};

/** Icon + title + body + optional call to action, centered in a card or the whole screen. */
export const EmptyState = ({ icon: Icon, title, body, action, variant = "full-screen" }: EmptyStateProps) => {
  const full = variant === "full-screen";
  return (
    <YStack flex={full ? 1 : undefined} items="center" justify="center" gap={8} p={full ? 24 : 16}>
      <Icon size={full ? 40 : 24} color={getTokens().color.mutedForeground.val} />
      <Text
        accessibilityRole="header"
        fontSize={16}
        lineHeight="24px"
        fontWeight="600"
        color="foreground"
        text="center"
      >
        {title}
      </Text>
      <Text fontSize={14} lineHeight="20px" color="mutedForeground" text="center">
        {body}
      </Text>
      {action ? (
        <Button mt={8} accessibilityLabel={action.label} onPress={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </YStack>
  );
};
