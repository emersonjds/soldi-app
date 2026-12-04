import type { ReactNode } from "react";
import { YStack } from "tamagui";

const TINT = {
  selected: { bg: "brandSoft", border: "brand" },
  overdue: { bg: "expenseSoft", border: "expense" },
} as const;

type CardProps = {
  children?: ReactNode;
  tint?: keyof typeof TINT;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

/** Bordered surface; `tint` marks selected/overdue, `onPress` makes it a button. */
export const Card = ({ children, tint, onPress, accessibilityLabel, testID }: CardProps) => (
  <YStack
    testID={testID}
    bg={tint ? TINT[tint].bg : "card"}
    borderWidth={1}
    borderColor={tint ? TINT[tint].border : "border"}
    rounded={12}
    p={16}
    gap={12}
    onPress={onPress}
    accessible={Boolean(onPress)}
    accessibilityRole={onPress ? "button" : undefined}
    accessibilityLabel={accessibilityLabel}
  >
    {children}
  </YStack>
);
