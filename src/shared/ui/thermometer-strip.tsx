import { Text, View, XStack, YStack } from "tamagui";

import { TIER_LABEL, TIER_ORDER, type Tier } from "@/shared/lib/tier";

import { TIER_TOKEN } from "./tier-pill";

/** The 5 tiers low to high with each word under its segment; the current one is taller and marked "Hoje". */
export const ThermometerStrip = ({ tier }: { tier: Tier }) => (
  <XStack accessible accessibilityLabel={`Termômetro: faixa ${TIER_LABEL[tier]}`} gap={4} items="flex-end">
    {TIER_ORDER.map((segment) => {
      const current = segment === tier;
      return (
        <YStack key={segment} testID={`thermometer-${segment}`} flex={1} items="center" gap={4}>
          {current ? (
            <Text fontSize={11} lineHeight="14px" fontWeight="700" color="foreground">
              Hoje
            </Text>
          ) : null}
          <View
            testID={`thermometer-bar-${segment}`}
            self="stretch"
            h={current ? 12 : 8}
            rounded="full"
            bg={TIER_TOKEN[segment]}
          />
          <Text
            fontSize={11}
            lineHeight="14px"
            fontWeight={current ? "700" : "400"}
            color={current ? "foreground" : "mutedForeground"}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {TIER_LABEL[segment]}
          </Text>
        </YStack>
      );
    })}
  </XStack>
);
