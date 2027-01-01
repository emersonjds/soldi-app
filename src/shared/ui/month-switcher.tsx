import * as Haptics from "expo-haptics";
import { CalendarDays, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { addMonths, monthLong, monthName, todayISO } from "@/shared/lib/date";

import { Icon } from "./icon";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";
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

/** Newest first, from the year eleven months ahead down to the opening one. */
const yearsSince = (openingDate: string, currentMonth: string) => {
  const newest = Number(addMonths(currentMonth, 11).slice(0, 4));
  return Array.from({ length: newest - Number(openingDate.slice(0, 4)) + 1 }, (_, index) => String(newest - index));
};

const YearSelect = ({ year, years, onPick }: { year: string; years: string[]; onPick: (year: string) => void }) => {
  const insets = useSafeAreaInsets();
  return (
    <Select value={{ value: year, label: year }} onValueChange={(option) => option && onPick(option.value)}>
      <SelectTrigger
        accessibilityLabel={`Ano, ${year}`}
        accessibilityHint="Escolher o ano"
        hitSlop={{ top: 8, bottom: 8 }}
        className="h-8 gap-1 rounded-full border-border bg-card py-0 dark:bg-card"
      >
        <SelectValue placeholder={year} className="text-label-md font-semibold" />
      </SelectTrigger>
      <SelectContent insets={{ top: insets.top, bottom: insets.bottom, left: 16, right: 16 }}>
        {years.map((listedYear) => (
          <SelectItem key={listedYear} value={listedYear} label={listedYear} className="min-h-12" />
        ))}
      </SelectContent>
    </Select>
  );
};

type MonthSwitcherProps = { month: string; onChange: (month: string) => void; openingDate?: string };

/** `‹ novembro de 2026 ›`, or `‹ novembro 2026⌄ ›` with an opening date; the month name goes back to the current São Paulo month. */
export const MonthSwitcher = ({ month, onChange, openingDate }: MonthSwitcherProps) => {
  const currentMonth = todayISO().slice(0, 7);
  const openingMonth = openingDate?.slice(0, 7) ?? "";
  const years = openingDate ? yearsSince(openingDate, currentMonth) : [];
  const hasYearList = years.length > 1;
  const change = (next: string) => {
    if (next === month) return;
    void Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };
  const pickYear = (year: string) => {
    const january = `${year}-01`;
    if (year === currentMonth.slice(0, 4)) return change(currentMonth);
    change(january < openingMonth ? openingMonth : january);
  };
  return (
    <View className="flex-row items-center self-start rounded-full bg-muted">
      <Arrow label="Mês anterior" glyph={ChevronLeft} onPress={() => change(addMonths(month, -1))} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={monthLong(month)}
        accessibilityHint="Voltar para o mês atual"
        onPress={() => change(currentMonth)}
        className="min-h-11 flex-row items-center"
      >
        <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 shadow-sm shadow-black/5">
          <Icon as={CalendarDays} size={16} className="text-brand-strong" />
          <Text className="text-label-md font-semibold text-foreground">
            {hasYearList ? monthName(month) : monthLong(month)}
          </Text>
        </View>
      </Pressable>
      {hasYearList ? (
        <View className="ml-1">
          <YearSelect year={month.slice(0, 4)} years={years} onPick={pickYear} />
        </View>
      ) : null}
      <Arrow label="Próximo mês" glyph={ChevronRight} onPress={() => change(addMonths(month, 1))} />
    </View>
  );
};
