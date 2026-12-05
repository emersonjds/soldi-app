import { View } from "react-native";

import type { Tier } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Text } from "./text";
import { TierPill } from "./tier-pill";

type DayHeaderProps = { label: string; tier?: Tier; className?: string };

/** Day label + the day's compact tier; opaque (muted strip by default) so it can stick over a scrolling list. */
export const DayHeader = ({ label, tier, className = "bg-muted" }: DayHeaderProps) => (
  <View testID="day-header" className={cn("flex-row items-center justify-between gap-2 px-4 py-1.5", className)}>
    <Text accessibilityRole="header" className="text-label-sm font-semibold text-foreground">
      {label}
    </Text>
    {tier ? <TierPill tier={tier} size="compact" /> : null}
  </View>
);
