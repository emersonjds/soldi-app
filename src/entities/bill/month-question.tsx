import { useEffect } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";

import { problemType } from "@/shared/api/problem-message";
import { nearMonth, slashDate } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Text } from "@/shared/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { type BillOfMonth, isScheduled } from "./model";

export type PaymentKind = "conta" | "fatura";

/** `settled`: why the month cannot be chosen. */
export type MonthOption = { month: string; label: string; settled?: "já paga" | "já marcada" | "fora do saldo" };

const settledOf = (row: BillOfMonth): MonthOption["settled"] => {
  if (isScheduled(row)) return "já marcada";
  if (row.paid) return "já paga";
  return row.skipped ? "fora do saldo" : undefined;
};

const daysApart = (one: string, other: string) => Math.abs(Date.parse(one) - Date.parse(other));

type AskMonth = {
  mode: "pay" | "edit";
  dueDate: string;
  date: string;
  other: BillOfMonth | undefined;
  chosen?: string;
};

/**
 * D69: which month a payment settles, or null when there is nothing to ask. `dueDate` belongs to the opened row in
 * Pagar and to the stored month in Editar; `other` is the bill's row in the month of `date`.
 */
export const askMonth = ({
  mode,
  dueDate,
  date,
  other,
  chosen,
}: AskMonth): { options: MonthOption[]; month: string } | null => {
  const own = dueDate.slice(0, 7);
  const dated = date.slice(0, 7);
  if (!other || dated === own || (mode === "pay" && dated < own)) return null;
  const settled = settledOf(other);
  const nearest = mode === "edit" && daysApart(date, other.due_date) < daysApart(date, dueDate) ? dated : own;
  const wanted = chosen === own || chosen === dated ? chosen : nearest;
  return {
    options: [
      { month: own, label: nearMonth(own, own), settled: undefined },
      { month: dated, label: nearMonth(dated, own), settled },
    ].sort((one, another) => one.month.localeCompare(another.month)),
    month: settled ? own : wanted,
  };
};

type MonthQuestionProps = {
  kind: PaymentKind;
  options: MonthOption[];
  chosen: string;
  onChoose: (month: string) => void;
};

export const MonthQuestion = ({ kind, options, chosen, onChoose }: MonthQuestionProps) => {
  const question = `Esta ${kind} é de qual mês?`;
  return (
    <View className="gap-2">
      <Text className="text-label-md font-semibold text-foreground">{question}</Text>
      <ToggleGroup
        type="single"
        value={chosen}
        onValueChange={(month) => month && onChoose(month)}
        accessibilityLabel={question}
        className="flex-row flex-wrap gap-2"
      >
        {options.map(({ month, label, settled }) => (
          <ToggleGroupItem
            key={month}
            value={month}
            disabled={settled !== undefined}
            className={cn("h-auto min-h-11 rounded-full px-4 py-2", month === chosen ? "bg-brand" : "bg-muted")}
          >
            <Text
              className={cn(
                "text-sm leading-5 font-semibold",
                month === chosen ? "text-brand-foreground" : "text-muted-foreground",
              )}
            >
              {settled ? `${label} · ${settled}` : label}
            </Text>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </View>
  );
};

type PaidMonthNoteProps = { kind: PaymentKind; month: string | undefined; date: string };

/** The month a payment settles: shown when it is not the month of `date`, otherwise only announced. */
export const PaidMonthNote = ({ kind, month, date }: PaidMonthNoteProps) => {
  const note = month && `Paga a ${kind} de ${nearMonth(month, date)}. O dinheiro sai em ${slashDate(date)}.`;
  const shown = month !== undefined && !date.startsWith(month);
  // Live regions are Android only, and one speaks only the text it shows.
  const spokenByRegion = shown && Platform.OS === "android";
  useEffect(() => {
    if (note && !spokenByRegion) AccessibilityInfo.announceForAccessibility(note);
  }, [note, spokenByRegion]);
  return (
    <View testID="paid-month-note" accessibilityLiveRegion="polite">
      {shown ? <Text className="text-body-md text-muted-foreground">{note}</Text> : null}
    </View>
  );
};

type RefusalContext = { kind: PaymentKind; month: string; openingDate: string | undefined };

/** `month` as the screen names it. */
export const paymentRefusal = (error: unknown, { kind, month, openingDate }: RefusalContext) => {
  const refusal = problemType(error);
  if (refusal === "bill-already-paid") return `A ${kind} de ${month} já está paga.`;
  if (refusal === "bill-ended") return `Esta ${kind} termina antes de ${month}.`;
  if (refusal === "before-opening-date" && openingDate)
    return `Escolha uma data a partir de ${slashDate(openingDate)}.`;
  return undefined;
};
