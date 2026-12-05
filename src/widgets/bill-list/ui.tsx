import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { type Bill, type BillOfMonth, useBills } from "@/entities/bill/model";
import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { BillPayPill } from "@/features/pay-bill/ui";
import type { Schemas } from "@/shared/api/client";
import { formatBRL } from "@/shared/lib/format-brl";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

type BillItem = { bill: Bill; row?: BillOfMonth; category?: Schemas["Category"] };

const byActiveThenDueDay = (left: Bill, right: Bill) =>
  Number(right.active) - Number(left.active) || left.due_day - right.due_day || left.name.localeCompare(right.name);

const Retry = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <View className="items-center gap-2 p-4">
    <Text className="text-center text-destructive">{message}</Text>
    <Button variant="ghost" className="min-h-11" onPress={onRetry}>
      <Text>Tentar de novo</Text>
    </Button>
  </View>
);

type BillRowProps = { item: BillItem; first: boolean; last: boolean };

/** One segment of the frame's list card: hairline sides, rounded at the ends, dividers between rows. */
const BillRow = ({ item: { bill, row, category }, first, last }: BillRowProps) => {
  const amount = row?.amount ?? bill.amount;
  const estimate = bill.variable && !row?.paid ? "≈ " : "";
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
          <Text className="text-caption text-muted-foreground">
            {`vence dia ${String(bill.due_day).padStart(2, "0")}${bill.variable ? " · valor variável" : ""}`}
          </Text>
        </View>
      </Pressable>
      <View className="items-end gap-1">
        {amount ? (
          <Text className="text-label-md font-semibold text-foreground tabular-nums">{`${estimate}${formatBRL(amount)}`}</Text>
        ) : null}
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
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([bills.refetch(), month.refetch()]);
    setRefreshing(false);
  };

  // Rows carried from an earlier month (D17) belong to Mês, not here.
  const items: BillItem[] = [...(bills.data ?? [])].sort(byActiveThenDueDay).map((bill) => ({
    bill,
    row: month.data?.bills_of_month.find((row) => row.bill_id === bill.id && row.due_date.startsWith(selectedMonth)),
    category: categories.data?.find((candidate) => candidate.id === bill.category_id),
  }));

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
          data={items}
          keyExtractor={(item) => item.bill.id}
          renderItem={({ item, index }) => (
            <BillRow item={item} first={index === 0} last={index === items.length - 1} />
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
