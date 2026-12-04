import type { ReactNode } from "react";
import { type ColorTokens, Text, XStack, YStack } from "tamagui";

/** Card section title with an optional caption and trailing link or chip. */
export const SectionHeader = ({
  title,
  caption,
  trailing,
}: {
  title: string;
  caption?: string;
  trailing?: ReactNode;
}) => (
  <XStack items="center" justify="space-between" gap={8}>
    <YStack flex={1}>
      <Text accessibilityRole="header" fontSize={16} lineHeight={24} fontWeight="600" color="foreground">
        {title}
      </Text>
      {caption ? (
        <Text fontSize={11} lineHeight={14} fontWeight="500" color={"mutedForeground" as ColorTokens}>
          {caption}
        </Text>
      ) : null}
    </YStack>
    {trailing}
  </XStack>
);
