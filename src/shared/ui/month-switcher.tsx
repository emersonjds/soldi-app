import * as Haptics from "expo-haptics";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { addMonths, monthLong, todayISO } from "@/shared/lib/date";

import { Icon } from "./icon";
import { Text } from "./text";

const Arrow = ({ label, onPress, glyph }: { label: string; onPress: () => void; glyph: LucideIcon }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="size-11 items-center justify-center rounded-full"
  >
    <Icon as={glyph} size={18} className="text-brand" />
  </Pressable>
);

/** `‹ novembro de 2026 ›`; tapping the label goes back to the current São Paulo month. */
export const MonthSwitcher = ({ month, onChange }: { month: string; onChange: (month: string) => void }) => {
  const change = (next: string) => {
    if (next === month) return;
    void Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };
  return (
    <View className="flex-row items-center justify-between">
      <Arrow label="Mês anterior" glyph={ChevronLeft} onPress={() => change(addMonths(month, -1))} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={monthLong(month)}
        accessibilityHint="Voltar para o mês atual"
        onPress={() => change(todayISO().slice(0, 7))}
        className="min-h-11 flex-row items-center"
      >
        <Text className="text-xl leading-7 font-semibold text-foreground">{monthLong(month)}</Text>
      </Pressable>
      <Arrow label="Próximo mês" glyph={ChevronRight} onPress={() => change(addMonths(month, 1))} />
    </View>
  );
};
