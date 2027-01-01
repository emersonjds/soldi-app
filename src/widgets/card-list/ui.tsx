import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { CreditCard, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { faturaStatus } from "@/entities/bill/fatura";
import { type BillOfMonth, type Card, rowCaption, useCards } from "@/entities/bill/model";
import { FaturaStatusPill } from "@/entities/bill/ui";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { BillAmount } from "@/features/pay-bill/ui";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

type CardItem = { card: Card; row?: BillOfMonth; loaded: boolean };

const openNewCard = () => router.push("/cards/new");

type CardRowProps = { item: CardItem; month: string; first: boolean; last: boolean };

/** One segment of the frame's list card; the whole row opens the card's fatura of `month`. */
const CardRow = ({ item: { card, row, loaded }, month, first, last }: CardRowProps) => {
  const status = faturaStatus(row);
  const caption = row?.skipped ? rowCaption(row, month) : `Fecha dia ${card.closing_day} · entra dia ${card.due_day}`;
  const amount = (
    <Money amount={row?.amount ?? "0.00"} tone={row?.skipped ? "muted" : "neutral"} struck={row?.skipped} />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={loaded ? `${card.name}, ${status ? `fatura ${status.toLowerCase()}` : caption}` : card.name}
      onPress={() => router.push({ pathname: "/cards/[id]", params: { id: card.id, month } })}
      className={cn(
        "min-h-11 flex-row items-center gap-3 border-x border-t border-border bg-card px-4 py-3 active:bg-muted",
        first && "rounded-t-card",
        last && "rounded-b-card border-b",
      )}
    >
      <CategoryIcon size={40} icon="credit-card" color="" />
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={2} className="text-body-md font-semibold text-foreground">
          {card.name}
        </Text>
        <Text className="text-caption text-muted-foreground">{caption}</Text>
      </View>
      {loaded ? (
        <View className="items-end gap-1">
          {row ? (
            <BillAmount row={row} name={card.name}>
              {amount}
            </BillAmount>
          ) : (
            amount
          )}
          {status ? <FaturaStatusPill status={status} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
};

/** Cartões: each card's fatura of the month selected on Mês, from that month's rows (D28). */
export const CardList = () => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const cards = useCards();
  const month = useMonth(selectedMonth);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([cards.refetch(), month.refetch()]);
    setRefreshing(false);
  };

  const body = () => {
    if (cards.isError) return <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />;
    if (!cards.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
        </View>
      );
    if (cards.data.length === 0)
      return (
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão ainda"
          body="Cadastre o cartão para lançar compras nele e ver a fatura."
          action={{ label: "Adicionar cartão", onPress: openNewCard }}
        />
      );
    // A row carried from an earlier month (D17) is that month's fatura, not this one.
    const items: CardItem[] = cards.data.map((card) => ({
      card,
      row: month.data?.bills_of_month.find((row) => row.bill_id === card.id && row.due_date.startsWith(selectedMonth)),
      loaded: month.data !== undefined,
    }));
    return (
      <>
        {month.isError ? (
          <View className="px-4 pt-3">
            <ErrorState variant="card-inline" error={month.error} onRetry={() => void month.refetch()} />
          </View>
        ) : null}
        <FlashList
          testID="card-list"
          data={items}
          keyExtractor={(item) => item.card.id}
          renderItem={({ item, index }) => (
            <CardRow item={item} month={selectedMonth} first={index === 0} last={index === items.length - 1} />
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: 112 }}
          refreshing={refreshing}
          onRefresh={refresh}
        />
        <Button
          accessibilityLabel="Novo cartão"
          className="absolute right-5 bottom-10 h-14 w-14 rounded-full bg-brand shadow-lg active:bg-brand-hover"
          onPress={openNewCard}
        >
          <Icon as={Plus} size={28} className="text-brand-foreground" />
        </Button>
      </>
    );
  };

  return <View className="flex-1 bg-background">{body()}</View>;
};
