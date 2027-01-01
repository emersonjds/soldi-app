import { router } from "expo-router";
import { Receipt } from "lucide-react-native";
import { View } from "react-native";

import { useFaturaMark } from "@/entities/bill/bank-mark";
import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { groupByDay, recentDays } from "@/entities/transaction/day-groups";
import { useTransactions } from "@/entities/transaction/model";
import { TransactionRow } from "@/entities/transaction/ui";
import type { Schemas } from "@/shared/api/client";
import { dayLabel, todayISO } from "@/shared/lib/date";
import { Card } from "@/shared/ui/card";
import { DayHeader } from "@/shared/ui/day-header";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { TextLink } from "@/shared/ui/text-link";

const openTransaction = (transaction: Schemas["Transaction"]) =>
  router.push({ pathname: "/transaction/[id]", params: { id: transaction.id, month: transaction.date.slice(0, 7) } });

/** The month's last 3 days of lançamentos with each day's projected tier; a month error only drops the pills. */
export const TransactionsCard = ({ month }: { month: string }) => {
  const transactionsQuery = useTransactions(month);
  const monthQuery = useMonth(month);
  const categories = useCategories();
  const faturaMark = useFaturaMark();

  if (transactionsQuery.isError)
    return (
      <Card>
        <SectionHeader title="Lançamentos" />
        <ErrorState
          variant="card-inline"
          error={transactionsQuery.error}
          onRetry={() => void transactionsQuery.refetch()}
        />
      </Card>
    );
  if (!transactionsQuery.data) return <Skeleton className="h-90" />;

  if (transactionsQuery.data.length === 0)
    return (
      <Card>
        <SectionHeader title="Lançamentos" />
        <EmptyState
          variant="card-inline"
          icon={Receipt}
          title="Nenhum lançamento ainda"
          body="Lance o que entrou e o que saiu, e o Soldi projeta o fim do mês."
          action={{ label: "Lançar agora", onPress: () => router.push("/add-transaction") }}
        />
      </Card>
    );

  const today = todayISO();
  const tierOf = (date: string) => monthQuery.data?.days.find((day) => day.date === date)?.projected_tier;

  return (
    <Card>
      <SectionHeader title="Lançamentos" />
      {recentDays(groupByDay(transactionsQuery.data), today).map((group) => (
        <View key={group.date}>
          <DayHeader
            label={dayLabel(group.date, today)}
            tier={tierOf(group.date)}
            className="rounded-md bg-muted px-2"
          />
          {group.transactions.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              categories={categories.data}
              mark={faturaMark(transaction.recurring_bill_id)}
              onPress={openTransaction}
            />
          ))}
        </View>
      ))}
      <TextLink onPress={() => router.push("/transactions")}>Ver o mês inteiro ›</TextLink>
    </Card>
  );
};
