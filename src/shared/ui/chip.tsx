import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

type ChipProps = {
  label: string;
  onPress: () => void;
  variant?: "filter" | "suggestion" | "removable" | "link";
  selected?: boolean;
  accessibilityLabel?: string;
  /** Decoration before the label. */
  mark?: ReactNode;
};

const TONE = {
  link: { pill: "bg-transparent px-0", text: "text-brand" },
  selected: { pill: "bg-brand active:bg-brand-hover", text: "text-brand-foreground" },
  idle: { pill: "bg-muted active:bg-accent", text: "text-foreground" },
} as const;

/** Pill control: single-select filter, suggestion, removable (✕) or "… ›" link. */
export const Chip = ({ label, onPress, variant = "filter", selected = false, accessibilityLabel, mark }: ChipProps) => {
  const filter = variant === "filter";
  const link = variant === "link";
  const state = selected ? "selected" : "idle";
  const tone = TONE[link ? "link" : state];
  const press = () => {
    if (filter) void Haptics.selectionAsync().catch(() => undefined);
    onPress();
  };
  return (
    <Button
      variant="ghost"
      role={link ? "link" : "button"}
      accessibilityLabel={accessibilityLabel ?? (variant === "removable" ? `Remover ${label}` : label)}
      accessibilityState={filter ? { selected } : undefined}
      onPress={press}
      hitSlop={6}
      className={cn("h-auto min-h-8 gap-1 self-start rounded-full px-3 py-0", tone.pill)}
    >
      {mark}
      <Text className={cn("shrink text-label-md font-semibold", tone.text)}>{link ? `${label} ›` : label}</Text>
      {variant === "removable" ? <Icon as={X} size={14} className="text-muted-foreground" /> : null}
    </Button>
  );
};
