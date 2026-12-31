import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useRef } from "react";
import { View } from "react-native";

import { type BillOfMonth, payDateOf, usePayBill, useUnpayBill } from "@/entities/bill/model";
import { paymentRefusal } from "@/entities/bill/month-question";
import { problemMessage } from "@/shared/api/problem-message";
import { dayMonthSeen, monthName, todayISO } from "@/shared/lib/date";
import { cents } from "@/shared/lib/tier";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { useToastStore } from "@/shared/ui/undo-toast";

const PAY_FAILED = "Não foi possível atualizar o pagamento. Tente de novo.";

/** §4.10: one tap pays the server's total, no sheet, and the link opens the sheet for another date; Desfazer waits for the payment to land, then removes it. */
export const PayFaturaButton = ({ row, total }: { row: BillOfMonth; total: string }) => {
  const pay = usePayBill();
  const unpay = useUnpayBill();
  const submitting = useRef(false);
  const payment = { billId: row.bill_id, month: row.due_date.slice(0, 7) };
  const payable = !row.paid && !row.skipped && cents(total) > 0;

  const showFailure = (error: unknown) => {
    const refusal = paymentRefusal(error, {
      kind: "fatura",
      month: monthName(payment.month),
      openingDate: undefined,
    });
    useToastStore.getState().show({ message: refusal ?? problemMessage(error, PAY_FAILED), tone: "error" });
  };

  const press = () => {
    if (submitting.current) return;
    submitting.current = true;
    const date = payDateOf(row);
    const paying = pay.mutateAsync({ ...payment, amount: total, date });
    paying.catch(showFailure).finally(() => {
      submitting.current = false;
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    useToastStore.getState().show({
      message: date > todayISO() ? `Fatura marcada para ${dayMonthSeen(date, payment.month)}` : "Fatura paga",
      onUndo: () =>
        void paying.then(
          () => unpay.mutate(payment, { onError: showFailure }),
          () => undefined,
        ),
    });
  };

  return (
    <View className="items-center gap-4">
      <Button
        className="h-13 w-full rounded-[14px] bg-brand active:bg-brand-hover"
        disabled={!payable || pay.isPending}
        onPress={press}
      >
        <Text className="text-base leading-6 font-semibold text-brand-foreground">Pagar fatura</Text>
      </Button>
      {payable ? (
        <TextLink
          onPress={() =>
            router.push({ pathname: "/bills/[id]/pay", params: { id: row.bill_id, month: payment.month } })
          }
        >
          Pagar em outra data
        </TextLink>
      ) : null}
    </View>
  );
};
