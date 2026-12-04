import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import { type ColorTokens, getTokens, Text, XStack } from "tamagui";

type ChipProps = {
  label: string;
  onPress: () => void;
  variant?: "filter" | "suggestion" | "removable" | "link";
  selected?: boolean;
};

const TONE = {
  link: { bg: "transparent", fg: "brand" },
  selected: { bg: "brand", fg: "brandForeground" },
  idle: { bg: "muted", fg: "foreground" },
} as const;

/** Pill control: single-select filter, suggestion, removable (✕) or "… ›" link. */
export const Chip = ({ label, onPress, variant = "filter", selected = false }: ChipProps) => {
  const filter = variant === "filter";
  const link = variant === "link";
  const state = selected ? "selected" : "idle";
  const tone = TONE[link ? "link" : state];
  const press = () => {
    if (filter) void Haptics.selectionAsync().catch(() => undefined);
    onPress();
  };
  return (
    <XStack
      accessible
      accessibilityRole={link ? "link" : "button"}
      accessibilityLabel={variant === "removable" ? `Remover ${label}` : label}
      accessibilityState={filter ? { selected } : undefined}
      onPress={press}
      hitSlop={6}
      self="flex-start"
      items="center"
      gap={4}
      minH={32}
      px={link ? 0 : 12}
      rounded="full"
      bg={tone.bg as ColorTokens}
    >
      <Text fontSize={12} lineHeight={16} fontWeight="600" color={tone.fg as ColorTokens}>
        {link ? `${label} ›` : label}
      </Text>
      {variant === "removable" ? <X size={14} color={getTokens().color.mutedForeground.val} /> : null}
    </XStack>
  );
};
