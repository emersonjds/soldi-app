import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { ChartPie, Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { useCategoryReport } from "@/entities/report/model";
import { useSettings } from "@/entities/settings/model";
import { useTransactions } from "@/entities/transaction/model";
import { isDeposit, TransactionRow } from "@/entities/transaction/ui";
import type { Schemas } from "@/shared/api/client";
import { addMonths, monthName } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { formatSentPct } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { DeltaChip, deltaDirection } from "@/shared/ui/delta-chip";
import { DonutChart, type DonutSlice } from "@/shared/ui/donut-chart";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { ScreenHeader } from "@/shared/ui/screen-header";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";

type Share = Schemas["CategoryShare"];

const LATEST = 5;
const OTHERS_BELOW_PCT = 2;

const openTransaction = (transaction: Schemas["Transaction"]) =>
  router.push({ pathname: "/transaction/[id]", params: { id: transaction.id, month: transaction.date.slice(0, 7) } });

/** Donut slices sized by cents; shares under 2% draw as one untappable "Outras" slice. */
const slicesOf = (shares: Share[], onPick: (share: Share) => void): DonutSlice[] => {
  const small = shares.filter((share) => Number(share.pct) < OTHERS_BELOW_PCT);
  return [
    ...shares
      .filter((share) => !small.includes(share))
      .map((share) => ({
        key: share.category_id,
        color: share.color,
        weight: cents(share.amount),
        onPress: () => onPick(share),
      })),
    { key: "outras", color: "muted", weight: small.reduce((sum, share) => sum + cents(share.amount), 0) },
  ];
};

const spokenDelta = (share: Share, previousMonth: string) => {
  const amount = `${formatSentPct(String(share.delta_pct).replace("-", ""))}%`;
  const direction = deltaDirection(share.delta_pct, share.previous_amount);
  if (direction === "up") return `, ${amount} a mais que ${previousMonth}`;
  if (direction === "down") return `, ${amount} a menos que ${previousMonth}`;
  if (direction === "flat") return `, igual a ${previousMonth}`;
  return direction === "new" ? ", novo" : "";
};

const LegendRow = ({
  share,
  selected,
  previousMonth,
  onPress,
}: {
  share: Share;
  selected: boolean;
  previousMonth: string;
  onPress: () => void;
}) => {
  const caption = `${formatSentPct(share.pct)}% das saídas`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${share.name}, ${formatBRL(share.amount)}, ${caption}${spokenDelta(share, previousMonth)}`}
      onPress={onPress}
      className={cn("rounded-xl active:bg-muted", selected && "bg-brand-soft")}
    >
      <ListRow
        icon={share.icon}
        color={share.color}
        title={share.name}
        caption={caption}
        trailing={
          <View className="flex-row items-center gap-2">
            <View className="items-end gap-1">
              <Money amount={share.amount} />
              <DeltaChip deltaPct={share.delta_pct} previousAmount={share.previous_amount} />
            </View>
            {selected ? <Icon as={Check} size={20} className="text-brand" /> : null}
          </View>
        }
      />
    </Pressable>
  );
};

const RecentSpending = ({ month, category }: { month: string; category?: Share }) => {
  const transactionsQuery = useTransactions(month, category?.category_id);
  const { data: categories = [] } = useCategories();
  const title = category ? `Lançamentos de ${category.name}` : "Últimos gastos";

  if (transactionsQuery.isError)
    return (
      <Card>
        <SectionHeader title={title} />
        <ErrorState
          variant="card-inline"
          error={transactionsQuery.error}
          onRetry={() => void transactionsQuery.refetch()}
        />
      </Card>
    );
  if (!transactionsQuery.data) return <Skeleton className="h-60" />;

  const spent = transactionsQuery.data
    .filter((transaction) => transaction.kind !== "income" && !isDeposit(transaction, categories))
    .sort((left, right) => right.date.localeCompare(left.date));

  return (
    <Card className="gap-1 px-0">
      <View className="px-4 pb-2">
        <SectionHeader
          title={title}
          trailing={
            category ? (
              <Badge variant="secondary">
                <Text>{`${spent.length} ${spent.length === 1 ? "lançamento" : "lançamentos"}`}</Text>
              </Badge>
            ) : undefined
          }
        />
      </View>
      {spent.slice(0, LATEST).map((transaction) => (
        <TransactionRow key={transaction.id} transaction={transaction} onPress={openTransaction} />
      ))}
      {category ? (
        <View className="px-4 pt-2">
          <TextLink
            onPress={() => router.push({ pathname: "/transactions", params: { categoryId: category.category_id } })}
          >
            {`Ver todas as transações de ${category.name} ›`}
          </TextLink>
        </View>
      ) : null}
    </Card>
  );
};

/** Keyed by month by the caller, so the category filter clears when the month changes. */
const MonthReport = ({ month }: { month: string }) => {
  const reportQuery = useCategoryReport(month);
  const [selectedId, setSelectedId] = useState<string>();

  if (reportQuery.isError) return <ErrorState error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />;
  if (!reportQuery.data)
    return (
      <View className="gap-3">
        <Skeleton className="h-72" />
        <Skeleton className="h-80" />
      </View>
    );

  const shares = [...reportQuery.data.spending].sort((left, right) => cents(right.amount) - cents(left.amount));
  if (shares.length === 0)
    return (
      <EmptyState
        icon={ChartPie}
        title={`Nenhum gasto em ${monthName(month)}`}
        body="Quando você lançar uma saída, ela aparece aqui por categoria."
        action={{ label: "Lançar gasto", onPress: () => router.push("/add-transaction") }}
      />
    );

  const pick = (share: Share) => {
    void Haptics.selectionAsync().catch(() => undefined);
    setSelectedId((current) => (current === share.category_id ? undefined : share.category_id));
  };
  const selected = shares.find((share) => share.category_id === selectedId);
  const previousMonth = monthName(addMonths(month, -1));

  return (
    <>
      <Card className="items-center">
        <DonutChart slices={slicesOf(shares, pick)} selectedKey={selected?.category_id}>
          <Text className="text-caption text-muted-foreground">Total de gastos</Text>
          <Money amount={reportQuery.data.spent_total} size="hero" />
        </DonutChart>
      </Card>
      <Card className="gap-1 px-0">
        <View className="px-4 pb-2">
          <SectionHeader title="Detalhamento" caption="Toque para filtrar" />
        </View>
        {shares.map((share) => (
          <LegendRow
            key={share.category_id}
            share={share}
            selected={share.category_id === selected?.category_id}
            previousMonth={previousMonth}
            onPress={() => pick(share)}
          />
        ))}
      </Card>
      {selected ? <Chip label="Ver todas as categorias" onPress={() => setSelectedId(undefined)} /> : null}
      <RecentSpending month={month} category={selected} />
    </>
  );
};

/** Para onde vai: the shared month's spending by category; tap a category to filter its lançamentos. */
export const SpendingReport = () => {
  const { month, setMonth } = useSelectedMonth();
  const openingDate = useSettings().data?.opening_date;
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: "active" });
    setRefreshing(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Para onde vai" onAvatarPress={() => router.push("/account")} />
      <ScrollView
        testID="spending-scroll"
        contentContainerClassName="grow gap-3 px-4 pt-4 pb-6"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColorClassName="accent-brand" />
        }
      >
        <MonthSwitcher month={month} onChange={setMonth} openingDate={openingDate} />
        <MonthReport key={month} month={month} />
      </ScrollView>
    </SafeAreaView>
  );
};
