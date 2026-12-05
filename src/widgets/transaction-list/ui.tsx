import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Receipt } from "lucide-react-native";
import { Text, YStack } from "tamagui";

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

type ListItem = { type: "day"; date: string } | { type: "row"; transaction: Schemas["Transaction"] };

const itemsOf = (transactions: Schemas["Transaction"][]): ListItem[] =>
  groupByDay(transactions).flatMap((group): ListItem[] => [
    { type: "day", date: group.date },
    ...group.transactions.map((transaction): ListItem => ({ type: "row", transaction })),
  ]);

type TransactionListProps = { day?: string; categoryId?: string };

/** The whole month (or the day of `day`) with sticky day headers; `day` or `categoryId` shows a removable filter chip. */
export const TransactionList = ({ day, categoryId }: TransactionListProps) => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const month = day?.slice(0, 7) ?? selectedMonth;
  const transactionsQuery = useTransactions(month, categoryId);
  const monthQuery = useMonth(month);
  const categories = useCategories();

  const filterLabel = day
    ? `Dia ${Number(day.slice(8, 10))}`
    : categories.data?.find((category) => category.id === categoryId)?.name;

  const body = () => {
    if (transactionsQuery.isError)
      return <ErrorState error={transactionsQuery.error} onRetry={() => void transactionsQuery.refetch()} />;
    if (!transactionsQuery.data)
      return (
        <YStack gap={8} p={16}>
          <Skeleton shape="line" width={120} />
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </YStack>
      );

    const transactions = day
      ? transactionsQuery.data.filter((transaction) => transaction.date === day)
      : transactionsQuery.data;
    if (transactions.length === 0 && (day || categoryId))
      return (
        <Text p={16} fontSize={14} lineHeight="20px" color="mutedForeground" text="center">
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
            <TransactionRow transaction={item.transaction} />
          )
        }
      />
    );
  };

  return (
    <YStack flex={1} bg="background">
      {filterLabel ? (
        <YStack px={16} pt={12} pb={4}>
          <Chip
            variant="removable"
            label={filterLabel}
            accessibilityLabel="Tirar filtro"
            onPress={() => router.replace("/transactions")}
          />
        </YStack>
      ) : null}
      {body()}
    </YStack>
  );
};
