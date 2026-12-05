import { View } from "react-native";

import { wholeShare } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Money } from "./money";
import { Text } from "./text";

const TONE = { bills: "bg-primary", saved: "bg-cat-11", free: "bg-muted" } as const;

export type StackedSegment = { label: string; amount: string; tone: keyof typeof TONE };

/** A 12 pt bar of the segments above zero, sized by their cents, with a legend of amount and whole share. */
export const StackedBar = ({ segments }: { segments: StackedSegment[] }) => {
  const shown = segments
    .map((segment) => ({ ...segment, amountCents: cents(segment.amount) }))
    .filter(({ amountCents }) => amountCents > 0);
  const base = shown.reduce((sum, { amountCents }) => sum + amountCents, 0);

  return (
    <View className="gap-3">
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="h-3 flex-row overflow-hidden rounded-full bg-muted"
      >
        {shown.map((segment) => (
          <View
            key={segment.label}
            testID={`segment-${segment.label}`}
            style={{ flexGrow: segment.amountCents }}
            className={cn("basis-0", TONE[segment.tone], segment.tone === "free" && "border border-border")}
          />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {shown.map((segment) => (
          <View key={segment.label} testID={`legend-${segment.label}`} className="min-w-24 flex-1 gap-0.5">
            <View className="flex-row items-center gap-1.5">
              <View className={cn("size-2.5 rounded-full border border-border", TONE[segment.tone])} />
              <Text className="text-xs leading-4 text-muted-foreground">{segment.label}</Text>
            </View>
            <View className="flex-row flex-wrap items-baseline gap-1">
              <Money amount={segment.amount} />
              <Text className="text-xs leading-4 tabular-nums text-muted-foreground">
                {`· ${wholeShare(segment.amountCents, base)}%`}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};
