import { View } from "react-native";

import type { Tier } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Text } from "./text";
import { TierPill } from "./tier-pill";

type DayHeaderProps = { label: string; tier?: Tier; className?: string };

/** Day label + the day's compact tier; opaque (the page background by default) so it can stick over a scrolling list. */
export const DayHeader = ({ label, tier, className = "bg-background" }: DayHeaderProps) => (
  <View testID="day-header" className={cn("flex-row items-center justify-between gap-2 px-4 py-2", className)}>
    <Text accessibilityRole="header" className="text-[13px] leading-4 font-semibold text-muted-foreground">
      {label}
    </Text>
    {tier ? <TierPill tier={tier} size="compact" /> : null}
  </View>
);
