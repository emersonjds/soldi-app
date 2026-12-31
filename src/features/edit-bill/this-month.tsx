import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { useChangeMonth } from "@/entities/bill/change-month";
import type { Bill, BillOfMonth } from "@/entities/bill/model";
import { BillLookup } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { monthName, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

const monthOfRow = (row: BillOfMonth) => row.due_date.slice(0, 7);

type ActionRowProps = { label: string; disabled: boolean; onPress: () => void };

const ActionRow = ({ label, disabled, onPress }: ActionRowProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    onPress={onPress}
    className="min-h-11 flex-row items-center justify-between gap-3 active:opacity-70 disabled:opacity-50"
  >
    <Text className="text-body-md text-foreground">{label}</Text>
    <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
  </Pressable>
);

const SectionTitle = ({ mes }: { mes: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{`Só em ${mes}`}</Text>
);

/** The payment's own sheet holds the month delete; the entry is listed under the month it was paid. */
const PaidSection = ({ row }: { row: BillOfMonth }) => {
  const pendingIds = useToastStore((state) => state.pendingIds);
  const { transaction_id: id, payment_date: paidOn } = row;
  if (!id || !paidOn || pendingIds.has(id)) return null;
  const mes = monthName(monthOfRow(row));
  return (
    <View className="gap-1 rounded-card bg-muted px-4 py-2">
      <SectionTitle mes={mes} />
      <ActionRow
        label={`Ver pagamento de ${mes}`}
        disabled={false}
        onPress={() => router.replace({ pathname: "/transaction/[id]", params: { id, month: paidOn.slice(0, 7) } })}
      />
    </View>
  );
};

const MonthSection = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const { remove, putBack, isPending } = useChangeMonth(row, onClose);
  const month = monthOfRow(row);
  const mes = monthName(month);
  const params = { id: row.bill_id, month };
  return (
    <View className="gap-1 rounded-card bg-muted px-4 py-2">
      <SectionTitle mes={mes} />
      {row.skipped ? null : (
        <ActionRow
          label="Mudar o valor deste mês"
          disabled={isPending}
          onPress={() => router.replace({ pathname: "/bills/[id]/month", params })}
        />
      )}
      {row.variable && !row.skipped ? null : (
        <ActionRow
          label="Pagar em outra data ou valor"
          disabled={isPending}
          onPress={() => router.replace({ pathname: "/bills/[id]/pay", params })}
        />
      )}
      {row.skipped ? null : <ActionRow label={`Excluir só de ${mes}`} disabled={isPending} onPress={remove} />}
      {row.skipped && row.due_date >= todayISO() ? (
        <ActionRow label="Colocar de volta" disabled={isPending} onPress={putBack} />
      ) : null}
    </View>
  );
};

type ThisMonthProps = { bill: Bill; month?: string; onClose: () => void };

/** The edit sheet's "Só em {mês}" for `month`, else the one open on Mês; a paid month only leads to its payment. */
export const ThisMonth = ({ bill, month: askedMonth, onClose }: ThisMonthProps) => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const month = askedMonth ?? selectedMonth;
  const row = useMonth(month).data?.bills_of_month.find(
    (candidate) => candidate.bill_id === bill.id && candidate.due_date.startsWith(month),
  );
  if (!row) return null;
  if (row.paid) return <PaidSection row={row} />;
  return <MonthSection row={row} onClose={onClose} />;
};

const MonthAmountSheet = ({ row, onClose }: { row: BillOfMonth; onClose: () => void }) => {
  const { change, normal, isPending } = useChangeMonth(row, onClose);
  const [amountCents, setAmountCents] = useState(() => cents(row.amount));
  const [submitted, setSubmitted] = useState(false);
  const mes = monthName(monthOfRow(row));

  const save = () => {
    setSubmitted(true);
    if (amountCents > 0) change({ amount: fromCents(amountCents), skipped: false }, `Valor de ${mes} ajustado`);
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
        <Button className="h-13 rounded-[14px] bg-brand active:bg-brand-hover" disabled={isPending} onPress={save}>
          <Text className="text-base leading-6 font-semibold text-brand-foreground">{`Salvar para ${mes}`}</Text>
        </Button>
        {row.adjusted ? (
          <Button
            variant="ghost"
            className="h-11"
            disabled={isPending}
            onPress={() => change({ amount: null, skipped: false }, "Valor normal de volta")}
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
