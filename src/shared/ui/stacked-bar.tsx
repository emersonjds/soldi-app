import { Text, View, XStack, YStack } from "tamagui";

import { wholeShare } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";

import { Money } from "./money";

const TONE = { bills: "primary", saved: "cat11", free: "muted" } as const;

export type StackedSegment = { label: string; amount: string; tone: keyof typeof TONE };

/** A 12 pt bar of the segments above zero, sized by their cents, with a legend of amount and whole share. */
export const StackedBar = ({ segments }: { segments: StackedSegment[] }) => {
  const shown = segments
    .map((segment) => ({ ...segment, value: cents(segment.amount) }))
    .filter(({ value }) => value > 0);
  const base = shown.reduce((sum, { value }) => sum + value, 0);

  return (
    <YStack gap={12}>
      <XStack
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        h={12}
        rounded="full"
        overflow="hidden"
        bg="muted"
      >
        {shown.map((segment) => (
          <View
            key={segment.label}
            testID={`segment-${segment.label}`}
            flexBasis={0}
            grow={segment.value}
            bg={TONE[segment.tone]}
            borderWidth={segment.tone === "free" ? 1 : 0}
            borderColor="border"
          />
        ))}
      </XStack>
      <XStack flexWrap="wrap" gap={12}>
        {shown.map((segment) => (
          <YStack key={segment.label} testID={`legend-${segment.label}`} flex={1} minW={96} gap={2}>
            <XStack items="center" gap={6}>
              <View w={10} h={10} rounded="full" bg={TONE[segment.tone]} borderWidth={1} borderColor="border" />
              <Text fontSize={12} lineHeight="16px" color="mutedForeground">
                {segment.label}
              </Text>
            </XStack>
            <XStack items="baseline" gap={4} flexWrap="wrap">
              <Money amount={segment.amount} />
              <Text fontSize={12} lineHeight="16px" color="mutedForeground" fontVariant={["tabular-nums"]}>
                {`· ${wholeShare(segment.value, base)}%`}
              </Text>
            </XStack>
          </YStack>
        ))}
      </XStack>
    </YStack>
  );
};
