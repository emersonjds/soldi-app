import { Text, XStack } from "tamagui";

import type { Tier } from "@/shared/lib/tier";

import { TierPill } from "./tier-pill";

/** Day label + the day's compact tier; opaque so it can stick over a scrolling list. */
export const DayHeader = ({ label, tier }: { label: string; tier?: Tier }) => (
  <XStack testID="day-header" items="center" justify="space-between" gap={8} px={16} py={8} bg="background">
    <Text accessibilityRole="header" fontSize={13} lineHeight="16px" fontWeight="600" color="mutedForeground">
      {label}
    </Text>
    {tier ? <TierPill tier={tier} size="compact" /> : null}
  </XStack>
);
