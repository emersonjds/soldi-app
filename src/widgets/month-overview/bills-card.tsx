import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { type BillOfMonth, isSettled, paymentCaption } from "@/entities/bill/model";
import { useMonth } from "@/entities/month/model";
import { BillPayPill } from "@/features/pay-bill/ui";
import { nearMonth } from "@/shared/lib/date";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { useToastStore } from "@/shared/ui/undo-toast";

const FILTERS = {
  Todas: () => true,
  "A pagar": (row: BillOfMonth) => !isSettled(row),
  Pagas: (row: BillOfMonth) => isSettled(row),
} as const;

type Filter = keyof typeof FILTERS;

const FILTER_LABELS: Filter[] = ["Todas", "A pagar", "Pagas"];

const MAX_ROWS = 5;

const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

const captionOf = (row: BillOfMonth, month: string) => {
  const payment = paymentCaption(row, month);
  if (payment) return payment;
  if (row.is_card) return `Fatura · vence dia ${dayMonth(row.due_date)}`;
  return `${row.overdue ? "Venceu" : "Vence"} dia ${dayMonth(row.due_date)}`;
};

/** Bills of the month by due date, filter chips, inline Pagar; a month error belongs to the hero. */
export const BillsCard = ({ month }: { month: string }) => {
  const monthQuery = useMonth(month);
  const [filter, setFilter] = useState<Filter>("Todas");
  const pendingIds = useToastStore((state) => state.pendingIds);

  if (monthQuery.isError) return null;
  if (!monthQuery.data) return <Skeleton className="h-80" />;

  const rows = monthQuery.data.bills_of_month
    .filter((row) => !pendingIds.has(row.bill_id))
    .sort((left, right) => left.due_date.localeCompare(right.due_date));
  if (rows.length === 0) return null;
  const toPay = rows.filter(FILTERS["A pagar"]).length;
  const shown = rows.filter(FILTERS[filter]);

  return (
    <Card>
      <SectionHeader
        title="Contas do mês"
        caption={`${rows.length} contas · ${toPay} a pagar`}
        trailing={<TextLink onPress={() => router.push("/bills")}>Ver todas</TextLink>}
      />
      <View className="flex-row gap-2">
        {FILTER_LABELS.map((label) => (
          <Chip key={label} label={label} selected={filter === label} onPress={() => setFilter(label)} />
        ))}
      </View>
      {shown.length === 0 ? (
        <Text className="text-body-md text-muted-foreground">
          {filter === "Pagas" ? "Nenhuma conta paga ainda." : "Nenhuma conta a pagar."}
        </Text>
      ) : null}
      <View>
        {shown.slice(0, MAX_ROWS).map((row) => {
          const dueMonth = row.due_date.slice(0, 7);
          const spokenName = dueMonth === month ? row.name : `${row.name} de ${nearMonth(dueMonth, month)}`;
          const listRow = (
            <ListRow
              icon={row.icon}
              color={row.color}
              title={row.name}
              caption={captionOf(row, month)}
              tint={row.overdue ? "overdue" : undefined}
              trailing={
                <View className="items-end gap-1">
                  <View className="flex-row items-center gap-1">
                    {row.variable && !row.paid ? <Text className="text-muted-foreground">≈</Text> : null}
                    <Money amount={row.amount} />
                  </View>
                  {row.is_card ? null : <BillPayPill row={row} name={spokenName} />}
                </View>
              }
            />
          );
          return (
            <Pressable
              key={`${row.bill_id}|${row.due_date}`}
              accessibilityRole="button"
              accessibilityLabel={`${row.is_card ? "Ver fatura" : "Abrir"} ${spokenName}`}
              className="active:bg-muted"
              onPress={() =>
                router.push({
                  pathname: row.is_card ? "/cards/[id]" : "/bills/[id]/edit",
                  params: { id: row.bill_id, month: dueMonth },
                })
              }
            >
              {listRow}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
};
