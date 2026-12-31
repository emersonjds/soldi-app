import { router } from "expo-router";
import { CalendarClock } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";

import { type BillOfMonth, isScheduled, payDateOf, usePayBill, useUnpayBill } from "@/entities/bill/model";
import { askMonth, MonthQuestion, PaidMonthNote, paymentRefusal } from "@/entities/bill/month-question";
import { BillLookup } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import { problemMessage } from "@/shared/api/problem-message";
import { dayMonthSeen, LAST_DATE, monthName, nearDay, nearMonth, todayISO } from "@/shared/lib/date";
import { cents, fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { DateChips } from "@/shared/ui/date-chips";
import { Icon } from "@/shared/ui/icon";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

const PAY_FAILED = "Não foi possível atualizar o pagamento. Tente de novo.";

const alertFailure = () => Alert.alert(PAY_FAILED);

const TONES = {
  pay: { pillClass: "bg-muted", textClass: "text-primary" },
  paySolid: { pillClass: "bg-brand active:bg-brand-hover", textClass: "text-brand-foreground" },
  overdue: { pillClass: "bg-expense-soft", textClass: "text-expense-text" },
  paid: { pillClass: "bg-income-soft", textClass: "text-tier-green-foreground" },
} as const;

const paymentOf = (row: BillOfMonth) => ({
  billId: row.bill_id,
  month: row.due_date.slice(0, 7),
  date: payDateOf(row),
});

const pillOf = (row: BillOfMonth, name: string, solid: boolean) => {
  if (row.payment_date && isScheduled(row)) {
    const day = dayMonthSeen(row.payment_date, row.due_date);
    return { label: `Desfazer pagamento marcado para ${day}, ${name}`, text: null, ...TONES.pay };
  }
  if (row.paid) return { label: `Pago, ${name}${row.variable ? "" : ": não paguei"}`, text: "✓ Pago", ...TONES.paid };
  if (row.overdue) return { label: `Pagar ${name}, vencida`, text: "Vencido", ...TONES.overdue };
  return { label: `Pagar ${name}`, text: "Pagar", ...(solid ? TONES.paySolid : TONES.pay) };
};

/** Port of web `BillStatus` at phone width: `✓ Pago` and the clock of a payment dated ahead undo, `Vencido` and `Pagar` pay; a variable bill asks its amount first. `solid` is the Contas fixas frame's filled Pagar. */
export const BillPayPill = ({ row, name, solid = false }: { row: BillOfMonth; name: string; solid?: boolean }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  if (row.skipped)
    return (
      <View className="rounded-full bg-muted px-3 py-1">
        <Text className="text-label-sm font-semibold text-muted-foreground">Pulada</Text>
      </View>
    );

  const busy = pay.isPending || unpay.isPending;
  const pill = pillOf(row, name, solid);
  const payment = paymentOf(row);
  const alertRefusal = (error: unknown) =>
    Alert.alert(
      paymentRefusal(error, { kind: "conta", month: monthName(payment.month), openingDate: undefined }) ?? PAY_FAILED,
    );
  const payAgain = () =>
    pay.mutateAsync({ ...payment, date: row.payment_date ?? row.due_date, amount: row.amount }).catch(alertRefusal);
  const undo = () =>
    unpay
      .mutateAsync(payment)
      .then(
        () => useToastStore.getState().show({ message: "Pagamento desfeito", onUndo: () => void payAgain() }),
        alertFailure,
      );
  const press = () => {
    if (row.paid) void undo();
    else if (row.variable)
      router.push({ pathname: "/bills/[id]/pay", params: { id: row.bill_id, month: payment.month } });
    else pay.mutate(payment, { onError: alertRefusal });
  };

  return (
    <Button
      variant="ghost"
      accessibilityLabel={pill.label}
      disabled={busy}
      onPress={press}
      hitSlop={6}
      className={cn("h-8 min-h-0 rounded-full px-4 py-0", pill.pillClass)}
    >
      {pill.text ? (
        <Text className={cn("text-label-sm font-semibold", pill.textClass)}>{pill.text}</Text>
      ) : (
        <Icon as={CalendarClock} size={14} className={pill.textClass} />
      )}
    </Button>
  );
};

/**
 * D69: amount, date and, when the date's month also owes the bill, the month it settles. The amount starts at that
 * month's own (D44: a variable bill's estimate; a card's fatura) until one is typed.
 */
export const PayAmountSheet = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  const openingDate = useSettings().data?.opening_date;
  const [typedCents, setTypedCents] = useState<number | null>(null);
  const [date, setDate] = useState(() => payDateOf(row));
  const [chosenMonth, setChosenMonth] = useState<string>();
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState<string>();
  // The optimistic patch marks this row paid before the server answers.
  const [heldRow, setHeldRow] = useState<BillOfMonth>();
  const paying = useRef(false);
  const open = useRef(true);
  useEffect(
    () => () => {
      open.current = false;
    },
    [],
  );

  const rowMonth = row.due_date.slice(0, 7);
  const dateMonth = date.slice(0, 7);
  const later = dateMonth > rowMonth;
  const otherMonth = useMonth(later ? dateMonth : rowMonth);
  const waiting = later && otherMonth.isPending;
  const otherRow = [heldRow, ...(otherMonth.data?.bills_of_month ?? [])].find(
    (candidate) => candidate?.bill_id === row.bill_id && candidate.due_date.startsWith(dateMonth),
  );
  const question = askMonth({ mode: "pay", dueDate: row.due_date, date, other: otherRow, chosen: chosenMonth });
  const month = question?.month ?? rowMonth;
  const paidRow = month === rowMonth || !otherRow ? row : otherRow;
  const amountCents = typedCents ?? cents(paidRow.amount);
  const kind = row.is_card ? "fatura" : "conta";
  const ahead = date > todayISO();

  const showScheduled = () => {
    const undo = () =>
      unpay
        .mutateAsync({ billId: row.bill_id, month })
        .catch(() => useToastStore.getState().show({ message: PAY_FAILED, tone: "error" }));
    useToastStore.getState().show({
      message: `${row.is_card ? "Fatura" : `${row.name} de ${nearMonth(month, rowMonth)}`} marcada para ${nearDay(date, rowMonth)}`,
      onUndo: () => void undo(),
    });
  };

  const submit = () => {
    setSubmitted(true);
    if (amountCents <= 0 || paying.current) return;
    paying.current = true;
    setHeldRow(otherRow);
    setFailure(undefined);
    // `mutate` callbacks never run once the sheet is gone; the promise does.
    void pay
      .mutateAsync({ billId: row.bill_id, month, date, amount: fromCents(amountCents) })
      .then(
        () => {
          if (open.current) onClose();
          if (ahead) showScheduled();
        },
        (error: Error) => {
          const message =
            paymentRefusal(error, { kind, month: nearMonth(month, rowMonth), openingDate }) ??
            problemMessage(error, PAY_FAILED);
          setHeldRow(undefined);
          if (open.current) setFailure(message);
          else useToastStore.getState().show({ message, tone: "error" });
        },
      )
      .finally(() => {
        paying.current = false;
      });
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={row.is_card ? "Pagar fatura" : `Pagar ${row.name}`} onClose={onClose} />
      <View className="min-h-16 flex-1 justify-center">
        <View className="self-center border-b border-input px-8 pb-2">
          <AmountDisplay amountCents={amountCents} />
        </View>
      </View>
      <View className="gap-3">
        <Text className="text-label-md font-semibold text-foreground">
          {ahead ? "Quando vai pagar?" : "Quando pagou?"}
        </Text>
        <DateChips date={date} onChange={setDate} min={openingDate} max={LAST_DATE} />
        {question ? (
          <MonthQuestion kind={kind} options={question.options} chosen={month} onChoose={setChosenMonth} />
        ) : null}
        <PaidMonthNote
          kind={kind}
          month={(question || month !== dateMonth) && !waiting ? month : undefined}
          date={date}
        />
      </View>
      <AmountKeypad amountCents={amountCents} onChange={setTypedCents} />
      <View className="gap-2">
        {submitted && amountCents <= 0 ? <Text className="text-destructive">Informe um valor</Text> : null}
        {failure ? <Text className="text-destructive">{failure}</Text> : null}
        <Button
          testID="pay-amount-submit"
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          disabled={pay.isPending || waiting}
          onPress={submit}
        >
          {pay.isPending || waiting ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">
            {ahead ? `Marcar para ${nearDay(date, rowMonth)}` : "Pagar"}
          </Text>
        </Button>
      </View>
    </ScrollView>
  );
};

type PayBillByIdProps = { billId: string; month: string; onClose: () => void };

/** The form-sheet route's body: the bill's unpaid row of `month`; a fixed bill or a fatura comes here to pay on another date or amount. */
export const PayBillById = ({ billId, month, onClose }: PayBillByIdProps) => {
  const monthQuery = useMonth(month);
  const found = monthQuery.data?.bills_of_month.find(
    (candidate) =>
      candidate.bill_id === billId && candidate.due_date.startsWith(month) && !candidate.paid && !candidate.skipped,
  );
  // Held once found: paying flips the row to paid at once, and the sheet must stay until the server answers.
  const [held, setHeld] = useState<BillOfMonth>();
  if (found && !held) setHeld(found);
  const row = held ?? found;
  return row ? <PayAmountSheet row={row} onClose={onClose} /> : <BillLookup query={monthQuery} onClose={onClose} />;
};
