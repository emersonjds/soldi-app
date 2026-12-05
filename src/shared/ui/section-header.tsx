import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "./text";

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
  <View className="flex-row items-center justify-between gap-2">
    <View className="flex-1">
      <Text accessibilityRole="header" className="text-base leading-6 font-semibold text-foreground">
        {title}
      </Text>
      {caption ? <Text className="text-[11px] leading-3.5 font-medium text-muted-foreground">{caption}</Text> : null}
    </View>
    {trailing}
  </View>
);
