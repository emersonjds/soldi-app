import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import { Button, Spinner, Text, XStack, YStack } from "tamagui";

import { type Bill, type BillOfMonth, useBills } from "@/entities/bill/model";
import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { EditBillSheet } from "@/features/edit-bill/ui";
import { BillPayPill, PayAmountSheet } from "@/features/pay-bill/ui";
import type { Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { CategoryIcon } from "@/shared/ui/category-icon";

type BillItem = { bill: Bill; row?: BillOfMonth; category?: Schemas["Category"] };

const byActiveThenDueDay = (left: Bill, right: Bill) =>
  Number(right.active) - Number(left.active) || left.due_day - right.due_day || left.name.localeCompare(right.name);

const Retry = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <YStack gap="2" items="center" p="4">
    <Text color="destructive" text="center">
      {message}
    </Text>
    <Button variant="quiet" minH={44} onPress={onRetry}>
      Tentar de novo
    </Button>
  </YStack>
);

type BillRowProps = { item: BillItem; onEdit: (bill: Bill) => void; onPayVariable: (row: BillOfMonth) => void };

const BillRow = ({ item: { bill, row, category }, onEdit, onPayVariable }: BillRowProps) => {
  const amount = row?.amount ?? bill.amount;
  const estimate = bill.variable && !row?.paid ? "≈ " : "";
  return (
    <XStack items="center" gap="3" px="4" py="2">
      <XStack
        flex={1}
        minH={44}
        items="center"
        gap="3"
        accessibilityRole="button"
        accessibilityLabel={`Editar ${bill.name}`}
        onPress={() => onEdit(bill)}
      >
        <CategoryIcon size={40} icon={category?.icon ?? ""} color={category?.color ?? ""} />
        <YStack flex={1} gap="1">
          <XStack items="center" gap="2">
            <Text shrink={1} numberOfLines={2} color={bill.active ? "foreground" : "mutedForeground"}>
              {bill.name}
            </Text>
            {bill.active ? null : (
              <Text fontSize={12} px="2" rounded="full" bg="muted" color="mutedForeground">
                Pausada
              </Text>
            )}
          </XStack>
          <Text fontSize={12} color="mutedForeground">
            {`vence dia ${String(bill.due_day).padStart(2, "0")}${bill.variable ? " · valor variável" : ""}`}
          </Text>
        </YStack>
      </XStack>
      <YStack items="flex-end" gap="1">
        {amount ? <Text color="foreground">{`${estimate}${formatBRL(amount)}`}</Text> : null}
        {/* Keyed: FlashList recycles cells, a pill's mutation state must not follow the cell to another bill. */}
        {row ? <BillPayPill key={row.bill_id} row={row} name={bill.name} onPayVariable={onPayVariable} /> : null}
      </YStack>
    </XStack>
  );
};

export const BillList = () => {
  const currentMonth = todayISO().slice(0, 7);
  const bills = useBills();
  const month = useMonth(currentMonth);
  const categories = useCategories();
  const [editing, setEditing] = useState<Bill | "new" | null>(null);
  const [paying, setPaying] = useState<BillOfMonth | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([bills.refetch(), month.refetch()]);
    setRefreshing(false);
  };

  // Rows carried from an earlier month (D17) belong to Mês, not here.
  const items: BillItem[] = [...(bills.data ?? [])].sort(byActiveThenDueDay).map((bill) => ({
    bill,
    row: month.data?.bills_of_month.find((row) => row.bill_id === bill.id && row.due_date.startsWith(currentMonth)),
    category: categories.data?.find((candidate) => candidate.id === bill.category_id),
  }));

  const newBillButton = (
    <Button theme="brand" minH={44} onPress={() => setEditing("new")}>
      Nova conta fixa
    </Button>
  );

  const body = () => {
    if (bills.isPending)
      return (
        <YStack flex={1} items="center" justify="center">
          <Spinner accessibilityLabel="Carregando contas" color="brand" />
        </YStack>
      );
    if (bills.isError) return <Retry message="Não foi possível carregar as contas." onRetry={() => bills.refetch()} />;
    if (items.length === 0)
      return (
        <YStack flex={1} gap="3" items="center" justify="center" p="4">
          <Text color="mutedForeground">Nenhuma conta fixa ainda</Text>
          {newBillButton}
        </YStack>
      );
    return (
      <>
        <XStack justify="flex-end" px="4" pt="3">
          {newBillButton}
        </XStack>
        {month.isError ? (
          <Retry message="Não foi possível carregar os pagamentos do mês." onRetry={() => month.refetch()} />
        ) : null}
        <FlashList
          testID="bill-list"
          data={items}
          keyExtractor={(item) => item.bill.id}
          renderItem={({ item }) => <BillRow item={item} onEdit={setEditing} onPayVariable={setPaying} />}
          refreshing={refreshing}
          onRefresh={refresh}
        />
      </>
    );
  };

  return (
    <YStack flex={1} bg="background">
      {body()}
      {editing ? (
        <EditBillSheet bill={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      ) : null}
      {paying ? <PayAmountSheet row={paying} onClose={() => setPaying(null)} /> : null}
    </YStack>
  );
};
