import { CalendarX, Check, Minus, Plus, TriangleAlert } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { useForecast } from "@/entities/forecast/model";
import type { DraftRow, MonthAhead } from "@/entities/forecast/months-ahead";
import { useSettings } from "@/entities/settings/model";
import { monthName, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, TIER_LABEL } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DateChips } from "@/shared/ui/date-chips";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { MiniLineChart } from "@/shared/ui/mini-line-chart";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { draftRows, parcelasHelper, simulate } from "./model";

const MAX_PARCELAS = 12;

const SEGMENT = { group: "flex-row gap-1 rounded-full bg-muted p-1", item: "h-11 flex-1 rounded-full" } as const;
const segmentItem = (selected: boolean) => cn(SEGMENT.item, selected ? "bg-brand" : "bg-transparent");
const segmentText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand-foreground" : "text-foreground");

const PAYMENT_OPTIONS = [
  { value: "once", label: "À vista" },
  { value: "split", label: "Parcelado" },
] as const;

const shortMonth = (month: string) => monthName(month).slice(0, 3);
const centsOf = (month: MonthAhead) => (month.low === null ? null : cents(month.low));

type StepperProps = { amountCents: number; count: number; onChange: (count: number) => void };

const ParcelasStepper = ({ amountCents, count, onChange }: StepperProps) => (
  <Card className="flex-row items-center gap-3">
    <View className="flex-1">
      <Text className="text-label-md font-semibold text-foreground">Parcelas</Text>
      <Text className="text-caption text-muted-foreground">{parcelasHelper(amountCents, count)}</Text>
    </View>
    <Button
      variant="outline"
      size="icon"
      accessibilityLabel="Menos uma parcela"
      className="size-11 rounded-full"
      onPress={() => onChange(Math.max(2, count - 1))}
    >
      <Icon as={Minus} size={20} className="text-foreground" />
    </Button>
    <Text testID="parcelas-count" className="w-8 text-center text-headline-sm font-semibold text-foreground">
      {count}
    </Text>
    <Button
      variant="outline"
      size="icon"
      accessibilityLabel="Mais uma parcela"
      className="size-11 rounded-full"
      onPress={() => onChange(Math.min(MAX_PARCELAS, count + 1))}
    >
      <Icon as={Plus} size={20} className="text-foreground" />
    </Button>
  </Card>
);

const Verdict = ({ firstRed, tightest }: ReturnType<typeof simulate>) => {
  if (firstRed)
    return (
      <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3 bg-tier-red-soft p-4">
        <Icon as={TriangleAlert} size={24} className="text-tier-red" />
        <Text className="flex-1 text-body-md font-semibold text-tier-red-foreground">
          {`Em ${monthName(firstRed.month)} você fica no vermelho: ${formatBRL(firstRed.low)}`}
        </Text>
      </View>
    );
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3 bg-tier-green-soft p-4">
      <View className="size-9 items-center justify-center rounded-full bg-brand">
        <Icon as={Check} size={20} className="text-brand-foreground" />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-body-md font-semibold text-foreground">Cabe no seu mês</Text>
        {tightest ? (
          <Text className="text-body-md text-muted-foreground">
            O mês mais apertado fica em{" "}
            <Text className="text-body-md font-semibold text-foreground">{formatBRL(tightest.low)}</Text>
            {` (${TIER_LABEL[tightest.lowest]})`}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

/** The purchase over the 12-month forecast; reads only, nothing is written (D16). */
const Result = ({ rows }: { rows: DraftRow[] }) => {
  const forecastQuery = useForecast();
  const settingsQuery = useSettings();

  if (forecastQuery.isError || settingsQuery.isError)
    return (
      <Card>
        <ErrorState
          variant="card-inline"
          error={forecastQuery.error ?? settingsQuery.error}
          onRetry={() => {
            void forecastQuery.refetch();
            void settingsQuery.refetch();
          }}
        />
      </Card>
    );
  if (!forecastQuery.data || !settingsQuery.data) return <Skeleton className="h-64" />;

  const result = simulate(forecastQuery.data, rows, settingsQuery.data);
  const { before, after, firstRed, tightest } = result;
  if (!tightest)
    return (
      <Card>
        <EmptyState
          variant="card-inline"
          icon={CalendarX}
          title="Ainda sem projeção"
          body="A projeção começa na data do seu saldo inicial."
        />
      </Card>
    );
  const markedMonth = firstRed ?? tightest;

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Verdict {...result} />
      <View className="border-t border-border p-4">
        <MiniLineChart
          labels={after.map((month) => shortMonth(month.month))}
          muted={{ label: "Sem a compra", values: before.map(centsOf) }}
          brand={{ label: "Com a compra", values: after.map(centsOf) }}
          marked={{ index: after.indexOf(markedMonth), alert: Boolean(firstRed) }}
        />
      </View>
    </Card>
  );
};

/** Posso comprar isso?: amount, à vista or parcelado, a date; after the first Simular every change re-simulates. */
export const PurchaseSimulator = () => {
  const forecast = useForecast().data;
  const [amountCents, setAmountCents] = useState(0);
  const [count, setCount] = useState(1);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(true);
  const today = forecast?.today ?? todayISO();
  const date = pickedDate ?? today;
  const payment = count === 1 ? "once" : "split";

  const changePayment = (choice: string | undefined) => {
    if (choice) setCount(choice === "once" ? 1 : 2);
  };
  const runSimulation = () => {
    setSimulated(true);
    setKeypadOpen(false);
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <Text className="text-center text-body-md text-muted-foreground">Simule uma compra. Nada é lançado.</Text>
      <View className="items-center gap-1">
        <Text className="text-label-md font-semibold text-muted-foreground">Quanto custa?</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Alterar valor"
          accessibilityValue={{ text: formatBRL(fromCents(amountCents)) }}
          onPress={() => setKeypadOpen((open) => !open)}
          className="min-h-11 border-b border-border px-6 pb-1"
        >
          <AmountDisplay amountCents={amountCents} />
        </Pressable>
      </View>
      {keypadOpen ? <AmountKeypad amountCents={amountCents} onChange={setAmountCents} /> : null}

      <ToggleGroup type="single" value={payment} onValueChange={changePayment} className={SEGMENT.group}>
        {PAYMENT_OPTIONS.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value} className={segmentItem(payment === option.value)}>
            <Text numberOfLines={1} className={segmentText(payment === option.value)}>
              {option.label}
            </Text>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {count > 1 ? <ParcelasStepper amountCents={amountCents} count={count} onChange={setCount} /> : null}

      <View className="gap-2">
        <Text className="text-label-md font-semibold text-foreground">Quando?</Text>
        <DateChips
          date={date}
          onChange={setPickedDate}
          range={{ from: today, to: forecast?.days.at(-1)?.date ?? today }}
        />
      </View>

      <Button
        className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
        disabled={amountCents === 0}
        onPress={runSimulation}
      >
        <Text className="text-base leading-6 font-semibold text-brand-foreground">Simular</Text>
      </Button>

      {simulated ? <Result rows={draftRows({ amountCents, date, count })} /> : null}
    </ScrollView>
  );
};
