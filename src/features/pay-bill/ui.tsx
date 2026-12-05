import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Button, Sheet, Spinner, Text, XStack, YStack } from "tamagui";

import { type BillOfMonth, usePayBill, useUnpayBill } from "@/entities/bill/model";
import { cents, fromCents } from "@/shared/lib/tier";
import { AmountKeypad } from "@/shared/ui/amount-keypad";

const PAY_FAILED = "Não foi possível atualizar o pagamento. Tente de novo.";

const alertFailure = () => Alert.alert(PAY_FAILED);

const TONES = {
  pay: { background: "muted", foreground: "primary" },
  overdue: { background: "expenseSoft", foreground: "expenseText" },
  paid: { background: "incomeSoft", foreground: "tierGreenForeground" },
} as const;

const paymentOf = (row: BillOfMonth) => ({ billId: row.bill_id, month: row.due_date.slice(0, 7) });

const pillOf = (row: BillOfMonth, name: string) => {
  if (row.paid) return { label: `Pago, ${name}${row.variable ? "" : ": não paguei"}`, text: "✓ Pago", ...TONES.paid };
  if (row.overdue) return { label: `Pagar ${name}, vencida`, text: "Vencido", ...TONES.overdue };
  return { label: `Pagar ${name}`, text: "Pagar", ...TONES.pay };
};

type BillPayPillProps = {
  row: BillOfMonth;
  name: string;
  /** A variable bill asks for this month's amount before paying. */
  onPayVariable: (row: BillOfMonth) => void;
};

/** Port of web `BillStatus` at phone width: `✓ Pago` undoes, `Vencido` and `Pagar` pay. */
export const BillPayPill = ({ row, name, onPayVariable }: BillPayPillProps) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  if (row.skipped) return null;

  const busy = pay.isPending || unpay.isPending;
  const pill = pillOf(row, name);
  const press = () => {
    if (row.paid) unpay.mutate(paymentOf(row), { onError: alertFailure });
    else if (row.variable) onPayVariable(row);
    else pay.mutate(paymentOf(row), { onError: alertFailure });
  };

  return (
    <Button
      minH={44}
      rounded="full"
      px="3"
      bg={pill.background}
      accessibilityLabel={pill.label}
      disabled={busy}
      onPress={press}
    >
      <Button.Text fontSize={12} fontWeight="600" color={pill.foreground}>
        {pill.text}
      </Button.Text>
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
    <Sheet
      open
      snapPoints={[80]}
      dismissOnSnapToBottom
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <Sheet.Overlay />
      <Sheet.Handle />
      <Sheet.Container>
        <XStack justify="space-between" items="center" px="4" pt="4">
          <Text fontSize={20} fontWeight="600" color="foreground" flex={1} numberOfLines={2}>
            {`Pagar ${row.name}`}
          </Text>
          <Button variant="quiet" onPress={onClose}>
            Fechar
          </Button>
        </XStack>

        <YStack p="4">
          <AmountKeypad amountCents={amountCents} onChange={setAmountCents} />
        </YStack>

        <YStack gap="2" p="4">
          {submitted && amountCents <= 0 ? <Text color="destructive">Informe um valor</Text> : null}
          {pay.error ? <Text color="destructive">{PAY_FAILED}</Text> : null}
          <Button
            theme="brand"
            h={48}
            disabled={pay.isPending}
            icon={pay.isPending ? <Spinner color="brandForeground" /> : undefined}
            onPress={submit}
          >
            Pagar
          </Button>
        </YStack>
      </Sheet.Container>
    </Sheet>
  );
};
