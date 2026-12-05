import { View } from "react-native";

import { TIER_LABEL, type Tier } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Badge } from "./badge";
import { Text } from "./text";

/** Static class names per tier so Tailwind finds them: dot, soft pill, readable text. */
export const TIER_CLASS = {
  red: { dot: "bg-tier-red", pill: "bg-tier-red-soft", text: "text-tier-red-foreground" },
  light_red: { dot: "bg-tier-light-red", pill: "bg-tier-light-red-soft", text: "text-tier-light-red-foreground" },
  yellow: { dot: "bg-tier-yellow", pill: "bg-tier-yellow-soft", text: "text-tier-yellow-foreground" },
  light_green: {
    dot: "bg-tier-light-green",
    pill: "bg-tier-light-green-soft",
    text: "text-tier-light-green-foreground",
  },
  green: { dot: "bg-tier-green", pill: "bg-tier-green-soft", text: "text-tier-green-foreground" },
} as const satisfies Record<Tier, { dot: string; pill: string; text: string }>;

/** Tier as dot + word, never color alone. */
export const TierPill = ({ tier, size = "default" }: { tier: Tier; size?: "default" | "compact" }) => {
  const compact = size === "compact";
  const label = TIER_LABEL[tier];
  return (
    <Badge
      accessible
      accessibilityLabel={`faixa ${label}`}
      className={cn(
        "self-start border-transparent",
        compact ? "gap-1 px-2 py-0.5" : "gap-1.5 px-3 py-1.5",
        TIER_CLASS[tier].pill,
      )}
    >
      <View testID="tier-dot" className={cn("rounded-full", compact ? "size-1.5" : "size-2", TIER_CLASS[tier].dot)} />
      <Text
        className={cn(
          "font-semibold",
          compact ? "text-[11px] leading-3.5" : "text-xs leading-4",
          TIER_CLASS[tier].text,
        )}
      >
        {label}
      </Text>
    </Badge>
  );
};
