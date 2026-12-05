import * as Haptics from "expo-haptics";
import { useRef } from "react";

import { type BillOfMonth, payDateOf, usePayBill, useUnpayBill } from "@/entities/bill/model";
import { problemMessage } from "@/shared/api/problem-message";
import { cents } from "@/shared/lib/tier";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

const PAY_FAILED = "Não foi possível atualizar o pagamento. Tente de novo.";

const showFailure = (error: unknown) =>
  useToastStore.getState().show({ message: problemMessage(error, PAY_FAILED), tone: "error" });

/** §4.10: one tap pays the server's total, no sheet; Desfazer waits for the payment to land, then removes it. */
export const PayFaturaButton = ({ row, total }: { row: BillOfMonth; total: string }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  const submitting = useRef(false);
  const payment = { billId: row.bill_id, month: row.due_date.slice(0, 7) };

  const press = () => {
    if (submitting.current) return;
    submitting.current = true;
    const paying = pay.mutateAsync({ ...payment, amount: total, date: payDateOf(row) });
    paying.catch(showFailure).finally(() => {
      submitting.current = false;
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    useToastStore.getState().show({
      message: "Fatura paga",
      onUndo: () =>
        void paying.then(
          () => unpay.mutate(payment, { onError: showFailure }),
          () => undefined,
        ),
    });
  };

  return (
    <Button
      className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
      disabled={row.paid || cents(total) <= 0 || pay.isPending}
      onPress={press}
    >
      <Text className="text-base leading-6 font-semibold text-brand-foreground">Pagar fatura</Text>
    </Button>
  );
};
