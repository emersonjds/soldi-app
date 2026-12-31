import { type Href, Redirect, router } from "expo-router";
import { CalendarClock } from "lucide-react-native";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from "react-native";

import { REMOVE_FAILED, useChangeMonth } from "@/entities/bill/change-month";
import {
  type BillOfMonth,
  canUndoPayment,
  isScheduled,
  isSettled,
  payDateOf,
  usePayBill,
  useUnpayBill,
} from "@/entities/bill/model";
import { askMonth, MonthQuestion, PaidMonthNote, paymentRefusal } from "@/entities/bill/month-question";
import { BillLookup } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import { problemMessage } from "@/shared/api/problem-message";
import { dayMonthSeen, LAST_DATE, monthName, nearDay, nearMonth, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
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

const showRemoveFailed = () => useToastStore.getState().show({ message: REMOVE_FAILED, tone: "error" });

const TONES = {
  pay: { pillClass: "bg-muted", textClass: "text-primary" },
  paySolid: { pillClass: "bg-brand active:bg-brand-hover", textClass: "text-brand-foreground" },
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
  if (row.paid) return { label: `Pago, ${name}: desfazer pagamento`, text: "✓ Pago", ...TONES.paid };
  return { label: `Pagar ${name}`, text: "Pagar", ...(solid ? TONES.paySolid : TONES.pay) };
};

/** A paid row's payment, listed under the month it was paid; undefined until the server names its entry. */
export const paymentHref = (row: BillOfMonth): Href | undefined =>
  row.paid && row.transaction_id && row.payment_date
    ? { pathname: "/transaction/[id]", params: { id: row.transaction_id, month: row.payment_date.slice(0, 7) } }
    : undefined;

/** The amount of a paid row opens its payment and a removed conta's opens its pay sheet; any other is plain. */
export const BillAmount = ({ row, name, children }: { row: BillOfMonth; name: string; children: ReactNode }) => {
  const month = row.due_date.slice(0, 7);
  // A removed row that still names an entry waits on that payment's delete.
  const payable = row.skipped && !row.is_card && !row.transaction_id;
  const href: Href | undefined = payable
    ? { pathname: "/bills/[id]/pay", params: { id: row.bill_id, month } }
    : paymentHref(row);
  if (!href) return children;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        payable ? `Abrir ${name} de ${monthName(month)}` : `${formatBRL(row.amount)}: ajustar valor pago de ${name}`
      }
      onPress={() => router.push(href)}
      className="min-h-11 min-w-11 items-end justify-center active:opacity-70"
    >
      {children}
    </Pressable>
  );
};

/** Port of web `BillStatus` at phone width: `Pagar` pays (a variable bill asks its amount first), `✓ Pago` and the clock of a payment dated ahead undo, and `✓ Pago` is plain text once the due day comes. A fatura has only the plain one. `solid` is the Contas fixas frame's filled Pagar. */
export const BillPayPill = ({ row, name, solid = false }: { row: BillOfMonth; name: string; solid?: boolean }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  if (row.skipped || (row.is_card && !isSettled(row))) return null;
  if (row.paid && (row.is_card || !canUndoPayment(row)))
    return (
      <View className={cn("h-8 justify-center rounded-full px-4", TONES.paid.pillClass)}>
        <Text className={cn("text-label-sm font-semibold", TONES.paid.textClass)}>✓ Pago</Text>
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
    pay
      .mutateAsync({ ...payment, date: row.payment_date ?? row.due_date, amount: row.amount, undo: true })
      .catch(alertRefusal);
  const undo = () =>
    unpay.mutateAsync(payment).then((monthRestored) => {
      if (monthRestored)
        useToastStore.getState().show({ message: "Pagamento desfeito", onUndo: () => void payAgain() });
      else showRemoveFailed();
    }, alertFailure);
  const press = () => {
    if (row.paid) {
      // The due day may have come with this row still on screen; from it on a delete removes the month.
      const href = canUndoPayment(row) ? undefined : paymentHref(row);
      if (href) router.push(href);
      else void undo();
    } else if (row.variable)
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

const MonthButton = ({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) => (
  <Button variant="ghost" className="h-11" disabled={disabled} onPress={onPress}>
    <Text className="font-semibold text-brand">{label}</Text>
  </Button>
);

/**
 * D69: amount, date and, when the date's month also owes the bill, the month it settles. The amount starts at that
 * month's own (D44: a variable bill's estimate; a card's fatura) until one is typed. A removed conta always settles its own month.
 */
export const PayAmountSheet = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  const monthChange = useChangeMonth(row, onClose);
  const openingDate = useSettings().data?.opening_date;
  const [typedCents, setTypedCents] = useState<number | null>(null);
  const [date, setDate] = useState(() => (row.skipped ? todayISO() : payDateOf(row)));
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
  const later = !row.skipped && dateMonth > rowMonth;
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
  const today = todayISO();
  const ahead = date > today;
  const mes = monthName(rowMonth);
  const busy = pay.isPending || monthChange.isPending;

  const showScheduled = () => {
    const undo = () =>
      unpay.mutateAsync({ billId: row.bill_id, month }).then(
        (monthRestored) => {
          if (!monthRestored) showRemoveFailed();
        },
        () => useToastStore.getState().show({ message: PAY_FAILED, tone: "error" }),
      );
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
    void pay.mutateAsync({ billId: row.bill_id, month, date, amount: fromCents(amountCents) }).then(
      () => {
        if (open.current) onClose();
        if (ahead) showScheduled();
      },
      (error: Error) => {
        const message =
          paymentRefusal(error, { kind, month: nearMonth(month, rowMonth), openingDate }) ??
          problemMessage(error, PAY_FAILED);
        paying.current = false;
        setHeldRow(undefined);
        if (open.current) setFailure(message);
        else useToastStore.getState().show({ message, tone: "error" });
      },
    );
  };

  const activeTitle = row.is_card ? "Pagar fatura" : `Pagar ${row.name}`;
  const title = row.skipped ? `${row.name} · ${mes}` : activeTitle;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={title} onClose={onClose} />
      {row.skipped ? <Text className="text-body-md text-muted-foreground">{`Fora do saldo de ${mes}.`}</Text> : null}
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
          disabled={busy || waiting}
          onPress={submit}
        >
          {pay.isPending || waiting ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">
            {ahead ? `Marcar para ${nearDay(date, rowMonth)}` : "Pagar"}
          </Text>
        </Button>
        {row.is_card ? null : (
          <View className="flex-row flex-wrap justify-center gap-2">
            {row.skipped ? null : (
              <MonthButton label={`Excluir só de ${mes}`} disabled={busy} onPress={monthChange.remove} />
            )}
            <MonthButton
              label="Editar conta"
              disabled={busy}
              onPress={() =>
                router.replace({ pathname: "/bills/[id]/edit", params: { id: row.bill_id, month: rowMonth } })
              }
            />
            {row.skipped && row.due_date >= today ? (
              <MonthButton label="Colocar de volta" disabled={busy} onPress={monthChange.putBack} />
            ) : null}
          </View>
        )}
      </View>
    </ScrollView>
  );
};

type PayBillByIdProps = { billId: string; month: string; onClose: () => void };

/** The form-sheet route's body: the bill's unpaid row of `month`, removed or not (a removed fatura stays out); a fixed bill or a fatura comes here to pay on another date or amount. A row already settled goes to its payment, a removed fatura to its card, a missing one to the bills list: a reminder may be tapped days later. */
export const PayBillById = ({ billId, month, onClose }: PayBillByIdProps) => {
  const monthQuery = useMonth(month);
  const listed = monthQuery.data?.bills_of_month.find(
    (candidate) => candidate.bill_id === billId && candidate.due_date.startsWith(month),
  );
  const payable = listed && !listed.paid && !(listed.skipped && listed.is_card) ? listed : undefined;
  // D72: the server settles a conta on its day, so an unpaid row kept from before it is out of date.
  const upToDate = payable !== undefined && (payable.skipped || payable.due_date > todayISO());
  const refreshing = monthQuery.isFetching && !upToDate;
  const found = refreshing ? undefined : payable;
  // Held once found: paying flips the row to paid at once, and the sheet must stay until the server answers.
  const [held, setHeld] = useState<BillOfMonth>();
  if (found && !held) setHeld(found);
  const row = held ?? found;
  if (row) return <PayAmountSheet row={row} onClose={onClose} />;
  if (monthQuery.isSuccess && !refreshing) {
    const elsewhere: Href = listed?.is_card ? { pathname: "/cards/[id]", params: { id: billId, month } } : "/bills";
    return <Redirect href={(listed && paymentHref(listed)) ?? elsewhere} />;
  }
  const { isPending, isError, error, refetch } = monthQuery;
  return <BillLookup query={{ isPending: isPending || refreshing, isError, error, refetch }} onClose={onClose} />;
};
