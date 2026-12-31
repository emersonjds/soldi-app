import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import {
  type Bill,
  type BillOfMonth,
  type MonthState,
  monthStateOf,
  useBills,
  useSetBillMonth,
} from "@/entities/bill/model";
import { BillLookup } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { problemMessage } from "@/shared/api/problem-message";
import { monthName } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Switch } from "@/shared/ui/switch";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

const MONTH_FAILED = "Não foi possível mudar este mês. Tente de novo.";

const monthOfRow = (row: BillOfMonth) => row.due_date.slice(0, 7);

/** Sends one month's own state (D56) and offers Desfazer, which sends the state it replaced, refetch or not. */
const useChangeMonth = (row: BillOfMonth) => {
  const showToast = useToastStore((state) => state.show);
  const normal = useBills().data?.find((bill) => bill.id === row.bill_id)?.amount ?? undefined;
  const setMonth = useSetBillMonth({ billId: row.bill_id, month: monthOfRow(row) }, (error) =>
    showToast({ message: problemMessage(error, MONTH_FAILED), tone: "error" }),
  );
  return {
    normal,
    change: (next: MonthState, message: string) => {
      const base = { billId: row.bill_id, month: monthOfRow(row), normal };
      const previous = monthStateOf(row);
      setMonth.mutate({ ...base, ...next });
      showToast({ message, onUndo: () => setMonth.mutate({ ...base, ...previous }) });
    },
  };
};

const ActionRow = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="min-h-11 flex-row items-center justify-between gap-3 active:opacity-70"
  >
    <Text className="text-body-md text-foreground">{label}</Text>
    <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
  </Pressable>
);

const MonthSection = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const { change } = useChangeMonth(row);
  const month = monthOfRow(row);
  const mes = monthName(month);
  const params = { id: row.bill_id, month };
  const toggleSkip = (skipped: boolean) => {
    onClose();
    const own = monthStateOf(row).amount;
    change({ amount: own, skipped }, skipped ? `${row.name} pulada em ${mes}` : `${row.name} volta a cobrar em ${mes}`);
  };
  return (
    <View className="gap-1 rounded-card bg-muted px-4 py-2">
      <Text className="text-label-md font-semibold text-foreground">{`Só em ${mes}`}</Text>
      {row.skipped ? null : (
        <ActionRow
          label="Mudar o valor deste mês"
          onPress={() => router.replace({ pathname: "/bills/[id]/month", params })}
        />
      )}
      {row.skipped || row.variable ? null : (
        <ActionRow
          label="Pagar em outra data ou valor"
          onPress={() => router.replace({ pathname: "/bills/[id]/pay", params })}
        />
      )}
      <View className="min-h-11 flex-row items-center justify-between gap-3">
        <Text className="text-body-md text-foreground">{`Pular ${mes}`}</Text>
        <Switch
          testID="skip-month"
          accessibilityLabel={`Pular ${mes}`}
          checked={row.skipped}
          onCheckedChange={toggleSkip}
        />
      </View>
    </View>
  );
};

type ThisMonthProps = { bill: Bill; month?: string; onClose: () => void };

/** The edit sheet's "Só em {mês}" for `month`, else the one open on Mês; a paid month has nothing of its own left to change. */
export const ThisMonth = ({ bill, month: askedMonth, onClose }: ThisMonthProps) => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const month = askedMonth ?? selectedMonth;
  const row = useMonth(month).data?.bills_of_month.find(
    (candidate) => candidate.bill_id === bill.id && candidate.due_date.startsWith(month),
  );
  if (!row || row.paid) return null;
  return <MonthSection row={row} onClose={onClose} />;
};

const MonthAmountSheet = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const { change, normal } = useChangeMonth(row);
  const [amountCents, setAmountCents] = useState(() => cents(row.amount));
  const [submitted, setSubmitted] = useState(false);
  const saved = useRef<boolean>(false);
  const mes = monthName(monthOfRow(row));

  const send = (next: MonthState, message: string) => {
    if (saved.current) return;
    saved.current = true;
    onClose();
    change(next, message);
  };
  const save = () => {
    setSubmitted(true);
    if (amountCents > 0) send({ amount: fromCents(amountCents), skipped: false }, `Valor de ${mes} ajustado`);
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={`${row.name} em ${mes}`} onClose={onClose} />
      <View className="min-h-24 flex-1 justify-center gap-2">
        <View className="self-center border-b border-input px-8 pb-2">
          <AmountDisplay amountCents={amountCents} />
        </View>
        {row.adjusted && normal ? (
          <Text className="text-center text-body-md text-muted-foreground">{`O normal é ${formatBRL(normal)}`}</Text>
        ) : null}
      </View>
      <AmountKeypad amountCents={amountCents} onChange={setAmountCents} />
      <View className="gap-2">
        {submitted && amountCents <= 0 ? <Text className="text-destructive">Informe um valor</Text> : null}
        <Button className="h-13 rounded-[14px] bg-brand active:bg-brand-hover" onPress={save}>
          <Text className="text-base leading-6 font-semibold text-brand-foreground">{`Salvar para ${mes}`}</Text>
        </Button>
        {row.adjusted ? (
          <Button
            variant="ghost"
            className="h-11"
            onPress={() => send({ amount: null, skipped: false }, "Valor normal de volta")}
          >
            <Text className="font-semibold text-brand">Voltar ao valor normal</Text>
          </Button>
        ) : null}
      </View>
    </ScrollView>
  );
};

type MonthAmountByIdProps = { billId: string; month: string; onClose: () => void };

/** The form-sheet route's body: the bill's unpaid, charged row of `month`. */
export const MonthAmountById = ({ billId, month, onClose }: MonthAmountByIdProps) => {
  const monthQuery = useMonth(month);
  const row = monthQuery.data?.bills_of_month.find(
    (candidate) =>
      candidate.bill_id === billId && candidate.due_date.startsWith(month) && !candidate.paid && !candidate.skipped,
  );
  return row ? <MonthAmountSheet row={row} onClose={onClose} /> : <BillLookup query={monthQuery} onClose={onClose} />;
};
