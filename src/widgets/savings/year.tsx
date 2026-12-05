import * as Haptics from "expo-haptics";
import { ChevronLeft, ChevronRight, type LucideIcon, PiggyBank } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { useSavingsYear } from "@/entities/report/model";
import type { Schemas } from "@/shared/api/client";
import { monthName, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

const BANDS = [
  { label: "menos de 5%", dot: "bg-tier-red" },
  { label: "5% a 15%", dot: "bg-tier-yellow" },
  { label: "mais de 15%", dot: "bg-tier-green" },
] as const;

// ponytail: Number() only picks the display band of a server percentage, never money math.
const bandOf = (ratePct: string) => {
  const rate = Number(ratePct);
  if (rate < 5) return BANDS[0];
  return rate <= 15 ? BANDS[1] : BANDS[2];
};

const sentPct = (ratePct: string) => `${ratePct.replace(".", ",")}%`;

const capitalized = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

const Dot = ({ className }: { className: string }) => <View className={cn("size-2 rounded-full", className)} />;

const YearArrow = ({
  label,
  glyph,
  disabled,
  onPress,
}: {
  label: string;
  glyph: LucideIcon;
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={disabled ? `${label}, indisponível` : label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    className={cn("size-11 items-center justify-center rounded-full", disabled && "opacity-40")}
  >
    <Icon as={glyph} size={18} className="text-muted-foreground" />
  </Pressable>
);

const MonthRow = ({ month, current }: { month: Schemas["SavingsMonth"]; current: boolean }) => (
  <View
    testID={`savings-month-${month.month}`}
    className={cn("flex-row items-center justify-between gap-3 rounded-xl px-3 py-3", current && "bg-brand-soft")}
  >
    <View className="flex-1 gap-1">
      <View className="flex-row items-center gap-2">
        <Text testID="savings-month-name" className="text-label-md font-semibold text-foreground">
          {capitalized(monthName(month.month))}
        </Text>
        {current ? (
          <Badge>
            <Text>Atual</Text>
          </Badge>
        ) : null}
      </View>
      <Text className="text-caption text-muted-foreground">{`Entradas: ${formatBRL(month.income)}`}</Text>
    </View>
    <View className="items-end gap-1">
      <Money amount={month.saved} />
      {month.rate_pct ? (
        <View className="flex-row items-center gap-1">
          <Dot className={bandOf(month.rate_pct).dot} />
          <Text className="text-caption text-muted-foreground">{sentPct(month.rate_pct)}</Text>
        </View>
      ) : null}
    </View>
  </View>
);

const YearReport = ({ year }: { year: number }) => {
  const yearQuery = useSavingsYear(year);
  if (yearQuery.isError) return <ErrorState error={yearQuery.error} onRetry={() => void yearQuery.refetch()} />;
  if (!yearQuery.data)
    return (
      <View className="gap-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-96" />
      </View>
    );

  const currentMonth = todayISO().slice(0, 7);
  const months = yearQuery.data.months.filter((month) => month.month <= currentMonth).reverse();
  if (months.every((month) => cents(month.deposited) === 0 && cents(month.withdrawn) === 0))
    return (
      <Alert icon={PiggyBank}>
        <AlertTitle>{`Nada guardado em ${year}`}</AlertTitle>
        <AlertDescription>Quando você guardar em um cofrinho, o mês aparece aqui.</AlertDescription>
      </Alert>
    );

  const { saved_total: savedTotal, rate_pct: ratePct } = yearQuery.data;
  return (
    <>
      <Card className="gap-1">
        <Text className="text-caption text-muted-foreground">{`Guardado em ${year}`}</Text>
        <Money amount={savedTotal} size="hero" />
        {ratePct ? (
          <Text className="text-caption text-muted-foreground">{`${sentPct(ratePct)} das entradas do ano`}</Text>
        ) : null}
      </Card>
      <Card className="gap-2 px-2">
        <View className="gap-2 px-2">
          <Text className="text-label-md font-semibold text-foreground">Quanto da entrada foi guardado</Text>
          <View className="flex-row flex-wrap gap-3">
            {BANDS.map((band) => (
              <View key={band.label} className="flex-row items-center gap-1">
                <Dot className={band.dot} />
                <Text className="text-caption text-muted-foreground">{band.label}</Text>
              </View>
            ))}
          </View>
        </View>
        {months.map((month) => (
          <MonthRow key={month.month} month={month} current={month.month === currentMonth} />
        ))}
      </Card>
    </>
  );
};

/** Meu ano: a year at a time, never past the current one; a remount per year keeps each year's own loading state. */
export const SavingsYearView = () => {
  const currentYear = Number(todayISO().slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const change = (next: number) => {
    void Haptics.selectionAsync().catch(() => undefined);
    setYear(next);
  };
  return (
    <>
      <View className="flex-row items-center self-center rounded-full bg-muted">
        <YearArrow label="Ano anterior" glyph={ChevronLeft} onPress={() => change(year - 1)} />
        <Text className="px-2 text-label-md font-semibold text-foreground">{year}</Text>
        <YearArrow
          label="Próximo ano"
          glyph={ChevronRight}
          disabled={year >= currentYear}
          onPress={() => change(year + 1)}
        />
      </View>
      <YearReport key={year} year={year} />
    </>
  );
};
