import { type ColorTokens, Text, View, XStack } from "tamagui";

import { TIER_LABEL, type Tier } from "@/shared/lib/tier";

const TOKEN = {
  red: "tierRed",
  light_red: "tierLightRed",
  yellow: "tierYellow",
  light_green: "tierLightGreen",
  green: "tierGreen",
} as const satisfies Record<Tier, string>;

/** Tier as dot + word, never color alone. */
export const TierPill = ({ tier, size = "default" }: { tier: Tier; size?: "default" | "compact" }) => {
  const compact = size === "compact";
  const label = TIER_LABEL[tier];
  return (
    <XStack
      accessible
      accessibilityLabel={`faixa ${label}`}
      self="flex-start"
      items="center"
      gap={compact ? 4 : 6}
      px={compact ? 8 : 12}
      py={compact ? 2 : 6}
      rounded="full"
      bg={`${TOKEN[tier]}Soft` as ColorTokens}
    >
      <View testID="tier-dot" w={compact ? 6 : 8} h={compact ? 6 : 8} rounded="full" bg={TOKEN[tier] as ColorTokens} />
      <Text
        fontSize={compact ? 11 : 12}
        lineHeight={compact ? 14 : 16}
        fontWeight="600"
        color={`${TOKEN[tier]}Foreground` as ColorTokens}
      >
        {label}
      </Text>
    </XStack>
  );
};
