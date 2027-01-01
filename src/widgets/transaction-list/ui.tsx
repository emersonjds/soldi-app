import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Receipt } from "lucide-react-native";
import { View } from "react-native";

import { useFaturaMark } from "@/entities/bill/bank-mark";
import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { groupByDay } from "@/entities/transaction/day-groups";
import { useTransactions } from "@/entities/transaction/model";
import { TransactionRow } from "@/entities/transaction/ui";
import type { Schemas } from "@/shared/api/client";
import { dayLabel, monthName, todayISO } from "@/shared/lib/date";
import { Chip } from "@/shared/ui/chip";
import { DayHeader } from "@/shared/ui/day-header";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

type ListItem = { type: "day"; date: string } | { type: "row"; transaction: Schemas["Transaction"] };

const itemsOf = (transactions: Schemas["Transaction"][]): ListItem[] =>
  groupByDay(transactions).flatMap((group): ListItem[] => [
    { type: "day", date: group.date },
    ...group.transactions.map((transaction): ListItem => ({ type: "row", transaction })),
  ]);

type TransactionListProps = { day?: string; categoryId?: string };

const openTransaction = (transaction: Schemas["Transaction"]) =>
  router.push({ pathname: "/transaction/[id]", params: { id: transaction.id, month: transaction.date.slice(0, 7) } });

/** The whole month (or the day of `day`) with sticky day headers; `day` or `categoryId` shows a removable filter chip. */
export const TransactionList = ({ day, categoryId }: TransactionListProps) => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const month = day?.slice(0, 7) ?? selectedMonth;
  const transactionsQuery = useTransactions(month, categoryId);
  const monthQuery = useMonth(month);
  const categories = useCategories();
  const faturaMark = useFaturaMark();

  const filterLabel = day
    ? `Dia ${Number(day.slice(8, 10))}`
    : categories.data?.find((category) => category.id === categoryId)?.name;

  const body = () => {
    if (transactionsQuery.isError)
      return <ErrorState error={transactionsQuery.error} onRetry={() => void transactionsQuery.refetch()} />;
    if (!transactionsQuery.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-3 w-30 rounded-md" />
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
        </View>
      );

    const transactions = day
      ? transactionsQuery.data.filter((transaction) => transaction.date === day)
      : transactionsQuery.data;
    if (transactions.length === 0 && (day || categoryId))
      return (
        <Text className="p-4 text-center text-body-md text-muted-foreground">
          {day ? "Nada neste dia." : `Nada nesta categoria em ${monthName(month)}.`}
        </Text>
      );
    if (transactions.length === 0)
      return (
        <EmptyState
          icon={Receipt}
          title="Nenhum lançamento ainda"
          body="Lance o que entrou e o que saiu, e o Soldi projeta o fim do mês."
          action={{ label: "Lançar agora", onPress: () => router.push("/add-transaction") }}
        />
      );

    const today = todayISO();
    const items = itemsOf(transactions);
    const tierOf = (date: string) => monthQuery.data?.days.find((monthDay) => monthDay.date === date)?.projected_tier;
    return (
      <FlashList
        data={items}
        keyExtractor={(item) => (item.type === "day" ? item.date : item.transaction.id)}
        getItemType={(item) => item.type}
        stickyHeaderIndices={items.flatMap((item, index) => (item.type === "day" ? [index] : []))}
        renderItem={({ item }) =>
          item.type === "day" ? (
            <DayHeader label={dayLabel(item.date, today)} tier={tierOf(item.date)} />
          ) : (
            <TransactionRow
              transaction={item.transaction}
              categories={categories.data}
              mark={faturaMark(item.transaction.recurring_bill_id)}
              onPress={openTransaction}
            />
          )
        }
      />
    );
  };

  return (
    <View className="flex-1 bg-background">
      {filterLabel ? (
        <View className="px-4 pt-3 pb-1">
          <Chip
            variant="removable"
            label={filterLabel}
            accessibilityLabel="Tirar filtro"
            onPress={() => router.replace("/transactions")}
          />
        </View>
      ) : null}
      {body()}
    </View>
  );
};
