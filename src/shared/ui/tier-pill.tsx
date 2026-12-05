import { Text, View, XStack } from "tamagui";

import { TIER_LABEL, type Tier } from "@/shared/lib/tier";

export const TIER_TOKEN = {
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
      bg={`${TIER_TOKEN[tier]}Soft` as const}
    >
      <View testID="tier-dot" w={compact ? 6 : 8} h={compact ? 6 : 8} rounded="full" bg={TIER_TOKEN[tier]} />
      <Text
        fontSize={compact ? 11 : 12}
        lineHeight={compact ? "14px" : "16px"}
        fontWeight="600"
        color={`${TIER_TOKEN[tier]}Foreground` as const}
      >
        {label}
      </Text>
    </XStack>
  );
};
