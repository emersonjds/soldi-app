import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";

import { type BillOfMonth, payDateOf, usePayBill, useUnpayBill } from "@/entities/bill/model";
import { BillLookup } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { problemMessage } from "@/shared/api/problem-message";
import { cents, fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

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
  if (row.paid) return { label: `Pago, ${name}${row.variable ? "" : ": não paguei"}`, text: "✓ Pago", ...TONES.paid };
  if (row.overdue) return { label: `Pagar ${name}, vencida`, text: "Vencido", ...TONES.overdue };
  return { label: `Pagar ${name}`, text: "Pagar", ...(solid ? TONES.paySolid : TONES.pay) };
};

/** Port of web `BillStatus` at phone width: `✓ Pago` undoes, `Vencido` and `Pagar` pay; a variable bill asks its amount first. `solid` is the Contas fixas frame's filled Pagar. */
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
  const press = () => {
    if (row.paid) unpay.mutate(paymentOf(row), { onError: alertFailure });
    else if (row.variable)
      router.push({ pathname: "/bills/[id]/pay", params: { id: row.bill_id, month: paymentOf(row).month } });
    else pay.mutate(paymentOf(row), { onError: alertFailure });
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
      <Text className={cn("text-label-sm font-semibold", pill.textClass)}>{pill.text}</Text>
    </Button>
  );
};

/** D44: a variable bill is paid with the amount typed here, prefilled with this month's estimate. */
export const PayAmountSheet = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const pay = usePayBill();
  const [amountCents, setAmountCents] = useState(() => cents(row.amount));
  const [submitted, setSubmitted] = useState(false);
  const paying = useRef(false);

  const submit = () => {
    setSubmitted(true);
    if (amountCents <= 0 || paying.current) return;
    paying.current = true;
    pay.mutate(
      { ...paymentOf(row), amount: fromCents(amountCents) },
      {
        onSuccess: () => onClose(),
        onSettled: () => {
          paying.current = false;
        },
      },
    );
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={`Pagar ${row.name}`} onClose={onClose} />
      <View className="min-h-24 flex-1 justify-center">
        <View className="self-center border-b border-input px-8 pb-2">
          <AmountDisplay amountCents={amountCents} />
        </View>
      </View>
      <AmountKeypad amountCents={amountCents} onChange={setAmountCents} />
      <View className="gap-2">
        {submitted && amountCents <= 0 ? <Text className="text-destructive">Informe um valor</Text> : null}
        {pay.error ? <Text className="text-destructive">{problemMessage(pay.error, PAY_FAILED)}</Text> : null}
        <Button
          testID="pay-amount-submit"
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          disabled={pay.isPending}
          onPress={submit}
        >
          {pay.isPending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">Pagar</Text>
        </Button>
      </View>
    </ScrollView>
  );
};

type PayBillByIdProps = { billId: string; month: string; onClose: () => void };

/** The form-sheet route's body: the bill's unpaid row of `month`; a fixed bill comes here to pay another amount. */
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
