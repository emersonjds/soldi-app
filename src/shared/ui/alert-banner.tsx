import { TriangleAlert } from "lucide-react-native";
import { getTokens, Text, XStack } from "tamagui";

type AlertBannerProps = { text: string; linkLabel: string; onLinkPress: () => void };

/** Danger notice: icon + text + link, on the overdue tint. */
export const AlertBanner = ({ text, linkLabel, onLinkPress }: AlertBannerProps) => (
  <XStack
    testID="alert-banner"
    items="center"
    gap={8}
    flexWrap="wrap"
    bg="expenseSoft"
    borderWidth={1}
    borderColor="expense"
    rounded={12}
    px={12}
    py={8}
  >
    <TriangleAlert testID="alert-icon" size={16} color={getTokens().color.expenseText.val} />
    <Text flex={1} fontSize={14} lineHeight="20px" color="expenseText">
      {text}
    </Text>
    <Text
      accessibilityRole="link"
      accessibilityLabel={linkLabel.replace(/\s*›$/, "")}
      onPress={onLinkPress}
      hitSlop={12}
      fontSize={14}
      lineHeight="20px"
      fontWeight="600"
      color="expenseText"
    >
      {linkLabel}
    </Text>
  </XStack>
);
