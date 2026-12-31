import * as Haptics from "expo-haptics";
import { CalendarDays, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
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
    <Icon as={glyph} size={18} className="text-muted-foreground" />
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
    <View className="flex-row items-center self-start rounded-full bg-muted">
      <Arrow label="Mês anterior" glyph={ChevronLeft} onPress={() => change(addMonths(month, -1))} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={monthLong(month)}
        accessibilityHint="Voltar para o mês atual"
        onPress={() => change(todayISO().slice(0, 7))}
        className="min-h-11 flex-row items-center"
      >
        <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 shadow-sm shadow-black/5">
          <Icon as={CalendarDays} size={16} className="text-brand-strong" />
          <Text className="text-label-md font-semibold text-foreground">{monthLong(month)}</Text>
        </View>
      </Pressable>
      <Arrow label="Próximo mês" glyph={ChevronRight} onPress={() => change(addMonths(month, 1))} />
    </View>
  );
};
