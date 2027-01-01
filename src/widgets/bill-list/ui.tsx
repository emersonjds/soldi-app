import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { ListFilter, Plus } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { type Bill, type BillOfMonth, isSettled, rowCaption, useBills } from "@/entities/bill/model";
import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { BillAmount, BillPayPill } from "@/features/pay-bill/ui";
import type { Schemas } from "@/shared/api/client";
import { monthShort, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { wholeShare } from "@/shared/lib/percent";
import { cents, fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Chip } from "@/shared/ui/chip";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Progress } from "@/shared/ui/progress";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

type BillItem = { bill: Bill; row?: BillOfMonth; category?: Schemas["Category"] };

const byActiveThenDueDay = (left: Bill, right: Bill) =>
  Number(right.active) - Number(left.active) || left.due_day - right.due_day || left.name.localeCompare(right.name);

const FILTERS = {
  Todas: () => true,
  Ativas: (bill: Bill) => bill.active,
  Pausadas: (bill: Bill) => !bill.active,
} as const;

type Filter = keyof typeof FILTERS;

const FILTER_LABELS: Filter[] = ["Todas", "Ativas", "Pausadas"];

const EMPTY_FILTER: Record<Filter, string> = {
  Todas: "",
  Ativas: "Nenhuma conta ativa.",
  Pausadas: "Nenhuma conta pausada.",
};

const sumCents = (rows: BillOfMonth[]) => rows.reduce((sum, row) => sum + cents(row.amount), 0);

/** 100% only once nothing is left, 0% only while nothing is paid. */
const paidShare = (paid: number, total: number) =>
  paid === 0 || paid === total ? wholeShare(paid, total) : Math.min(99, Math.max(1, wholeShare(paid, total)));

/** The month's rows in integer cents, a skipped month owing nothing; hidden while the month owes nothing. */
const Summary = ({ rows, month }: { rows: BillOfMonth[]; month: string }) => {
  const owing = rows.filter((row) => !row.skipped);
  const total = sumCents(owing);
  if (total === 0) return null;
  const paid = sumCents(owing.filter((row) => isSettled(row)));
  const share = paidShare(paid, total);
  const today = todayISO();
  const [next] =
    month >= today.slice(0, 7)
      ? owing
          .filter((row) => !row.paid && row.due_date >= today)
          .sort((left, right) => left.due_date.localeCompare(right.due_date))
      : [];
  return (
    <Card className="mb-4">
      <View className="flex-row flex-wrap items-baseline gap-x-2">
        <Money amount={fromCents(paid)} size="card" />
        <Text className="text-body-md text-muted-foreground">{`pagas de ${formatBRL(fromCents(total))}`}</Text>
      </View>
      <Progress value={share} className="h-2 bg-muted" indicatorClassName="rounded-full bg-brand" />
      <View className="flex-row justify-between gap-2">
        <Text className="text-label-md font-semibold text-brand">{`Pago (${share}%)`}</Text>
        <Text className="text-label-md text-muted-foreground">{`Falta ${formatBRL(fromCents(total - paid))}`}</Text>
      </View>
      {next ? (
        <Text className="text-caption text-muted-foreground">
          {`Próximo vencimento: ${next.name}, dia ${Number(next.due_date.slice(8, 10))}`}
        </Text>
      ) : null}
    </Card>
  );
};

const Retry = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <View className="items-center gap-2 p-4">
    <Text className="text-center text-destructive">{message}</Text>
    <Button variant="ghost" className="min-h-11" onPress={onRetry}>
      <Text>Tentar de novo</Text>
    </Button>
  </View>
);

/** A parcelada also reads its parcela of the month and its end month; a bill with no row this month only its day. */
const captionOf = (bill: Bill, row?: BillOfMonth) => {
  if (!row) return `Dia ${bill.due_day}${bill.variable ? " · valor variável" : ""}`;
  const caption = rowCaption(row, row.due_date.slice(0, 7));
  if (row.skipped || !row.installment || !bill.last_month) return caption;
  return `Parcela ${row.installment} de ${row.installments} · até ${monthShort(bill.last_month)} · ${caption}`;
};

/** A payment whose delete waits on its toast already reads as the removed month the server will answer with. */
const withoutPending = (row: BillOfMonth, pendingIds: ReadonlySet<string>): BillOfMonth =>
  row.transaction_id && pendingIds.has(row.transaction_id)
    ? { ...row, paid: false, payment_date: null, skipped: true }
    : row;

type BillRowProps = { item: BillItem; first: boolean; last: boolean };

/** One segment of the frame's list card: hairline sides, rounded at the ends, dividers between rows. */
const BillRow = ({ item: { bill, row, category }, first, last }: BillRowProps) => {
  const amount = row?.amount ?? bill.amount;
  const estimate = bill.variable && !row?.paid && !row?.skipped ? "≈ " : "";
  const amountText = amount ? (
    <Text
      className={cn(
        "text-label-md font-semibold tabular-nums",
        row?.skipped ? "text-muted-foreground line-through" : "text-foreground",
      )}
    >{`${estimate}${formatBRL(amount)}`}</Text>
  ) : null;
  return (
    <View
      className={cn(
        "flex-row items-center gap-3 border-x border-t border-border bg-card px-4 py-3",
        first && "rounded-t-card",
        last && "rounded-b-card border-b",
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar ${bill.name}`}
        accessibilityValue={{ text: captionOf(bill, row) }}
        onPress={() => router.push({ pathname: "/bills/[id]/edit", params: { id: bill.id } })}
        className="min-h-11 flex-1 flex-row items-center gap-3"
      >
        <CategoryIcon size={40} icon={category?.icon ?? ""} color={category?.color ?? ""} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={2}
              className={cn(
                "shrink text-body-md font-semibold",
                bill.active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {bill.name}
            </Text>
            {bill.active ? null : (
              <Text className="rounded-full bg-muted px-2 text-label-sm text-muted-foreground">Pausada</Text>
            )}
          </View>
          <Text className="text-caption text-muted-foreground">{captionOf(bill, row)}</Text>
        </View>
      </Pressable>
      <View className="items-end gap-1">
        {row ? (
          <BillAmount row={row} name={bill.name}>
            {amountText}
          </BillAmount>
        ) : (
          amountText
        )}
        {/* Keyed: FlashList recycles cells, a pill's mutation state must not follow the cell to another bill. */}
        {row ? <BillPayPill key={row.bill_id} row={row} name={bill.name} solid /> : null}
      </View>
    </View>
  );
};

export const BillList = () => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const bills = useBills();
  const month = useMonth(selectedMonth);
  const categories = useCategories();
  const pendingIds = useToastStore((state) => state.pendingIds);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("Todas");

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([bills.refetch(), month.refetch()]);
    setRefreshing(false);
  };

  // Rows carried from an earlier month (D17) belong to Mês, not here.
  const ownRows = (month.data?.bills_of_month ?? [])
    .filter((row) => row.due_date.startsWith(selectedMonth))
    .map((row) => withoutPending(row, pendingIds));
  const items: BillItem[] = [...(bills.data ?? [])].sort(byActiveThenDueDay).map((bill) => ({
    bill,
    row: ownRows.find((row) => row.bill_id === bill.id),
    category: categories.data?.find((candidate) => candidate.id === bill.category_id),
  }));
  const shown = items.filter((item) => FILTERS[filter](item.bill));
  const monthRows = items.flatMap((item) => (item.row ? [item.row] : []));

  const openNewBill = () => router.push("/bills/new");

  const body = () => {
    if (bills.isPending)
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator accessibilityLabel="Carregando contas" colorClassName="accent-brand" />
        </View>
      );
    if (bills.isError) return <Retry message="Não foi possível carregar as contas." onRetry={() => bills.refetch()} />;
    if (items.length === 0)
      return (
        <View className="flex-1 items-center justify-center gap-3 p-4">
          <Text className="text-muted-foreground">Nenhuma conta fixa ainda</Text>
          <Button className="h-11 bg-brand active:bg-brand-hover" onPress={openNewBill}>
            <Text className="font-semibold text-brand-foreground">Nova conta fixa</Text>
          </Button>
        </View>
      );
    return (
      <>
        {month.isError ? (
          <Retry message="Não foi possível carregar os pagamentos do mês." onRetry={() => month.refetch()} />
        ) : null}
        <FlashList
          testID="bill-list"
          data={shown}
          keyExtractor={(item) => item.bill.id}
          ListHeaderComponent={
            <>
              <Summary rows={monthRows} month={selectedMonth} />
              <View className="mb-4 flex-row gap-2">
                {FILTER_LABELS.map((label) => (
                  <Chip key={label} label={label} selected={filter === label} onPress={() => setFilter(label)} />
                ))}
              </View>
            </>
          }
          ListEmptyComponent={
            <Alert icon={ListFilter} accessible>
              <AlertTitle>{EMPTY_FILTER[filter]}</AlertTitle>
            </Alert>
          }
          renderItem={({ item, index }) => (
            <BillRow item={item} first={index === 0} last={index === shown.length - 1} />
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: 112 }}
          refreshing={refreshing}
          onRefresh={refresh}
        />
        <Button
          accessibilityLabel="Nova conta fixa"
          className="absolute right-5 bottom-10 h-14 w-14 rounded-full bg-brand shadow-lg active:bg-brand-hover"
          onPress={openNewBill}
        >
          <Icon as={Plus} size={28} className="text-brand-foreground" />
        </Button>
      </>
    );
  };

  return <View className="flex-1 bg-background">{body()}</View>;
};
