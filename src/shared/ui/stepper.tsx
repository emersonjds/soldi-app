import { Minus, Plus } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

type StepperProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  testID?: string;
  className?: string;
  /** Left of the buttons: the label and its helper. */
  children?: ReactNode;
};

/** `−  N  +` count, clamped to `min`..`max`. */
export const Stepper = ({
  value,
  min,
  max,
  onChange,
  decreaseLabel,
  increaseLabel,
  testID,
  className,
  children,
}: StepperProps) => (
  <View className={cn("flex-row items-center gap-3", className)}>
    <View className="flex-1">{children}</View>
    <Button
      variant="outline"
      size="icon"
      accessibilityLabel={decreaseLabel}
      className="size-11 rounded-full"
      onPress={() => onChange(Math.max(min, value - 1))}
    >
      <Icon as={Minus} size={20} className="text-foreground" />
    </Button>
    <Text testID={testID} className="w-8 text-center text-label-md font-semibold text-foreground">
      {value}
    </Text>
    <Button
      variant="outline"
      size="icon"
      accessibilityLabel={increaseLabel}
      className="size-11 rounded-full"
      onPress={() => onChange(Math.min(max, value + 1))}
    >
      <Icon as={Plus} size={20} className="text-foreground" />
    </Button>
  </View>
);
