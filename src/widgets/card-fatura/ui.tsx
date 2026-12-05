import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import { Pencil } from "lucide-react-native";
import { View } from "react-native";

import { faturaDates, faturaStatus } from "@/entities/bill/fatura";
import { useCards, useFatura } from "@/entities/bill/model";
import { FaturaStatusPill } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { groupByDay } from "@/entities/transaction/day-groups";
import { TransactionRow } from "@/entities/transaction/ui";
import { PayFaturaButton } from "@/features/pay-fatura/ui";
import type { Schemas } from "@/shared/api/client";
import { addMonths, dayLabel, dayMonth, monthName, todayISO } from "@/shared/lib/date";
import { cents } from "@/shared/lib/tier";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DayHeader } from "@/shared/ui/day-header";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

type ListItem = { type: "day"; date: string } | { type: "row"; transaction: Schemas["Transaction"] };

const itemsOf = (transactions: Schemas["Transaction"][]): ListItem[] =>
  groupByDay(transactions).flatMap((group): ListItem[] => [
    { type: "day", date: group.date },
    ...group.transactions.map((transaction): ListItem => ({ type: "row", transaction })),
  ]);

const openTransaction = (transaction: Schemas["Transaction"]) =>
  router.push({ pathname: "/transaction/[id]", params: { id: transaction.id, month: transaction.date.slice(0, 7) } });

type CardFaturaProps = { cardId: string; month: string };

/** Fatura: the server's total and status up top, the compras by day below; title is the card's name. */
export const CardFatura = ({ cardId, month }: CardFaturaProps) => {
  const cards = useCards();
  const card = cards.data?.find((candidate) => candidate.id === cardId);
  const fatura = useFatura(month, cardId);
  const monthQuery = useMonth(month);
  const row = monthQuery.data?.bills_of_month.find(
    (candidate) => candidate.bill_id === cardId && candidate.due_date.startsWith(month),
  );
  const loaded = monthQuery.data !== undefined;
  const dates = card && faturaDates(month, card.closing_day, card.due_day);
  // An archived card leaves the list (D28) but its faturas stay payable; its row still names it.
  const title = card?.name ?? (cards.data && loaded ? `Fatura de ${row?.name ?? "cartão excluído"}` : "Fatura");
  const today = todayISO();
  const caption = dates
    ? `Vence dia ${dayMonth(dates.due)} · fecha dia ${dayMonth(dates.closes)}`
    : row && `Vence dia ${dayMonth(row.due_date)}`;

  const body = () => {
    if (fatura.isError) return <ErrorState error={fatura.error} onRetry={() => void fatura.refetch()} />;
    if (!fatura.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-36" />
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
        </View>
      );

    const { total, carried, entries } = fatura.data;
    const items = itemsOf(entries);
    const hero = (
      <Card className="mb-4 gap-2">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="text-body-md text-muted-foreground">{`Fatura de ${monthName(month)}`}</Text>
          {dates && loaded ? <FaturaStatusPill status={faturaStatus(row, dates.closes, today)} /> : null}
        </View>
        <Money amount={total} size="hero" />
        {caption ? <Text className="text-body-md text-muted-foreground">{caption}</Text> : null}
        {cents(carried) > 0 ? (
          <View testID="fatura-carried" className="flex-row items-center justify-between gap-2">
            <Text className="shrink text-body-md text-foreground">
              {`Restante da fatura de ${monthName(addMonths(month, -1))}`}
            </Text>
            <Money amount={carried} />
          </View>
        ) : null}
      </Card>
    );
    return (
      <FlashList
        data={items}
        keyExtractor={(item) => (item.type === "day" ? item.date : item.transaction.id)}
        getItemType={(item) => item.type}
        ListHeaderComponent={hero}
        ListEmptyComponent={
          <Text className="text-center text-body-md text-muted-foreground">
            {`Nenhuma compra neste cartão em ${monthName(month)}.`}
          </Text>
        }
        renderItem={({ item }) =>
          item.type === "day" ? (
            <DayHeader label={dayLabel(item.date, today)} />
          ) : (
            <TransactionRow transaction={item.transaction} onPress={openTransaction} />
          )
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      />
    );
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title,
          headerRight: card
            ? () => (
                <Button
                  variant="ghost"
                  size="icon"
                  accessibilityLabel="Editar cartão"
                  className="h-11 w-11"
                  onPress={() => router.push({ pathname: "/cards/[id]/edit", params: { id: card.id } })}
                >
                  <Icon as={Pencil} size={20} className="text-foreground" />
                </Button>
              )
            : undefined,
        }}
      />
      {body()}
      {monthQuery.isError ? (
        <View className="px-4 pt-3 pb-8">
          <ErrorState variant="card-inline" error={monthQuery.error} onRetry={() => void monthQuery.refetch()} />
        </View>
      ) : null}
      {row && fatura.data ? (
        <View className="border-t border-border bg-background px-4 pt-3 pb-8">
          <PayFaturaButton row={row} total={fatura.data.total} />
        </View>
      ) : null}
    </View>
  );
};
