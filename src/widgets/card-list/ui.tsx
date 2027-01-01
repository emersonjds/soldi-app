import { FlashList } from "@shopify/flash-list";
import { useQueries } from "@tanstack/react-query";
import { router } from "expo-router";
import { CreditCard, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { faturaStatus } from "@/entities/bill/fatura";
import { type BillOfMonth, type Card, isScheduled, rowCaption, useCards } from "@/entities/bill/model";
import { faturaQuery } from "@/entities/bill/queries";
import { FaturaStatusPill } from "@/entities/bill/ui";
import { useCurrentDay } from "@/entities/month/current-day";
import { monthQuery, useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { useFeature } from "@/entities/session/model";
import { useSettings } from "@/entities/settings/model";
import { BillAmount } from "@/features/pay-bill/ui";
import { formatBRL } from "@/shared/lib/format-brl";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

import { byDateThenName, type CardRow, cardMonths, cardRow, type Fatura } from "./card-row";

type CardItem = { card: Card; row?: BillOfMonth; loaded: boolean };

const openNewCard = () => router.push("/cards/new");

const NoCard = ({ body }: { body: string }) => (
  <EmptyState
    icon={CreditCard}
    title="Nenhum cartão ainda"
    body={body}
    action={{ label: "Adicionar cartão", onPress: openNewCard }}
  />
);

const NewCardButton = () => (
  <Button
    accessibilityLabel="Novo cartão"
    className="absolute right-5 bottom-10 h-14 w-14 rounded-full bg-brand shadow-lg active:bg-brand-hover"
    onPress={openNewCard}
  >
    <Icon as={Plus} size={28} className="text-brand-foreground" />
  </Button>
);

const useRefresh = (refetch: () => Promise<unknown>) => {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };
  return { refreshing, onRefresh };
};

type MonthCardRowProps = { item: CardItem; month: string; first: boolean; last: boolean };

/** One segment of the frame's list card; the whole row opens the card's fatura of `month`. */
const MonthCardRow = ({ item: { card, row, loaded }, month, first, last }: MonthCardRowProps) => {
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
const MonthCardList = () => {
  const selectedMonth = useSelectedMonth((state) => state.month);
  const cards = useCards();
  const month = useMonth(selectedMonth);
  const refresh = useRefresh(() => Promise.all([cards.refetch(), month.refetch()]));

  const body = () => {
    if (cards.isError) return <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />;
    if (!cards.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-18" />
          <Skeleton className="h-18" />
        </View>
      );
    if (cards.data.length === 0) return <NoCard body="Cadastre o cartão para lançar compras nele e ver a fatura." />;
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
            <MonthCardRow item={item} month={selectedMonth} first={index === 0} last={index === items.length - 1} />
          )}
          contentContainerStyle={{ padding: 16, paddingBottom: 112 }}
          {...refresh}
        />
        <NewCardButton />
      </>
    );
  };

  return body();
};

type Read = { isPending: boolean; isFetched: boolean; fetchStatus: string };

/** A retry keeps the rows on screen, and an offline read never settles. */
const isFirstLoad = ({ isPending, isFetched, fetchStatus }: Read) =>
  isPending && !isFetched && fetchStatus !== "paused";

const NOTHING: Fatura = { total: "0.00", paid: "0.00", next: "0.00" };

const useCardRows = () => {
  const today = useCurrentDay();
  const cards = useCards();
  const settings = useSettings();
  const openingDate = settings.data?.opening_date ?? "";
  const opening = openingDate.slice(0, 7);
  const needed = isFirstLoad(settings)
    ? []
    : (cards.data ?? []).flatMap((card) =>
        cardMonths(card, today)
          .filter((month) => month >= opening)
          .map((month) => ({ cardId: card.id, month })),
      );
  const thisMonth = today.slice(0, 7);
  const months = [...new Set(needed.flatMap(({ month }) => [thisMonth, month]))];
  const views = useQueries({ queries: months.map((month) => monthQuery(month)) });
  const faturas = useQueries({ queries: needed.map(({ cardId, month }) => faturaQuery(month, cardId)) });
  const thisMonthView = views[months.indexOf(thisMonth)];

  const [shown, setShown] = useState(false);
  const loading = [cards, settings].some(isFirstLoad) || (!shown && [...views, ...faturas].some(isFirstLoad));
  if (!loading && cards.data && !shown) setShown(true);

  const readsOf = (cardId: string, month: string) => ({
    view: views[months.indexOf(month)],
    fatura: faturas[needed.findIndex((each) => each.cardId === cardId && each.month === month)],
  });
  const queriesOf = (card: Card) =>
    cardMonths(card, today).flatMap((month) => Object.values(readsOf(card.id, month)).filter((query) => query));

  const read = (cardId: string, month: string): Fatura | undefined => {
    if (month < opening) return NOTHING;
    const reads = readsOf(cardId, month);
    const [view, fatura] = [reads.view?.data, reads.fatura?.data];
    if (!view || !fatura) return undefined;
    const row = view.bills_of_month.find((bill) => bill.bill_id === cardId && bill.due_date.startsWith(month));
    return { total: fatura.total, paid: row?.paid ? row.amount : fatura.paid, next: fatura.ahead[0]?.total, row };
  };

  /** SOL-290: only this month's view lists the payments of earlier months still ahead. */
  const earlier = (card: Card) =>
    (thisMonthView?.data?.bills_of_month ?? []).filter(
      (bill) =>
        bill.bill_id === card.id && bill.due_date.slice(0, 7) < cardMonths(card, today)[0] && isScheduled(bill, today),
    );

  return {
    cards,
    loading,
    rows: (cards.data ?? [])
      .map((card) => {
        const row = cardRow(
          card,
          { read: (month) => read(card.id, month), earlier: earlier(card), opening: openingDate },
          today,
          formatBRL,
        );
        const reads = [...queriesOf(card), ...(thisMonthView ? [thisMonthView] : [])];
        return {
          ...row,
          incomplete: row.incomplete || (thisMonthView !== undefined && !thisMonthView.data),
          loading: reads.some(isFirstLoad),
        };
      })
      .sort(byDateThenName),
    refetch: () => Promise.all([cards, settings, ...views, ...faturas].map((query) => query.refetch())),
    retry: (card: Card) => {
      for (const query of new Set([thisMonthView, ...queriesOf(card)])) if (!query.data) void query.refetch();
    },
  };
};

const FaturaRow = ({ row, onRetry }: { row: CardRow & { loading: boolean }; onRetry: () => void }) => {
  const { id, name, credit_limit } = row.card;
  const details = [row.until, ...row.notes];
  return (
    <View className="mb-3 gap-3 rounded-card border border-border bg-card p-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={row.label}
        accessibilityHint={details.join(". ")}
        onPress={() => router.push({ pathname: "/cards/[id]", params: { id, month: row.bill.due_date.slice(0, 7) } })}
        className="min-h-11 flex-row items-start gap-3 rounded-xl active:bg-muted"
      >
        <CategoryIcon size={40} icon="credit-card" color="" />
        <View className="flex-1 gap-1">
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
            <Text numberOfLines={2} className="shrink text-body-lg font-semibold text-foreground">
              {name}
            </Text>
            {row.amount === undefined ? (
              <Text accessibilityLabel="valor indisponível" className="text-headline-md font-bold text-foreground">
                —
              </Text>
            ) : (
              <Money size="card" amount={row.amount} />
            )}
          </View>
          <Text className="text-body-md text-foreground">{row.when}</Text>
          {row.gathering ? <Text className="text-body-md text-muted-foreground">{row.gathering}</Text> : null}
          {details.map((line) => (
            <Text key={line} className="text-body-md text-muted-foreground">
              {line}
            </Text>
          ))}
        </View>
      </Pressable>
      {credit_limit ? (
        <Text className="pl-13 text-caption text-muted-foreground">{`Limite ${formatBRL(credit_limit)}`}</Text>
      ) : null}
      {row.incomplete && !row.loading ? (
        <Button
          variant="ghost"
          className="h-auto min-h-11"
          accessibilityLabel={`Tentar de novo no ${name}`}
          onPress={onRetry}
        >
          <Text className="text-brand-strong">Tentar de novo</Text>
        </Button>
      ) : null}
      <Button
        variant="outline"
        className="h-auto min-h-11"
        accessibilityLabel={`Lançar compra no ${name}`}
        onPress={() => router.push({ pathname: "/add-transaction", params: { cardId: id } })}
      >
        <Text>Lançar compra</Text>
      </Button>
    </View>
  );
};

/** Each card's leading fatura and the one gathering, whatever month Mês shows. */
const FaturaCardList = () => {
  const { cards, loading, rows, refetch, retry } = useCardRows();
  const refresh = useRefresh(refetch);

  if (loading)
    return (
      <View className="gap-3 p-4">
        <Skeleton className="h-44 rounded-card" />
        <Skeleton className="h-44 rounded-card" />
      </View>
    );
  if (!cards.data) return <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />;
  if (rows.length === 0) return <NoCard body="Cadastre seu cartão. Cada compra nele se junta numa fatura só." />;
  return (
    <>
      <FlashList
        testID="card-list"
        data={rows}
        keyExtractor={(row) => row.card.id}
        renderItem={({ item }) => <FaturaRow row={item} onRetry={() => retry(item.card)} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 112 }}
        {...refresh}
      />
      <NewCardButton />
    </>
  );
};

export const CardList = () => {
  const showsFaturas = useFeature("cards");
  return <View className="flex-1 bg-background">{showsFaturas ? <FaturaCardList /> : <MonthCardList />}</View>;
};
