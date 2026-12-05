import { router } from "expo-router";
import { useState } from "react";
import { Text, XStack, YStack } from "tamagui";

import type { BillOfMonth } from "@/entities/bill/model";
import { useMonth } from "@/entities/month/model";
import { BillPayPill, PayAmountSheet } from "@/features/pay-bill/ui";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";

const FILTERS = {
  Todas: () => true,
  "A pagar": (row: BillOfMonth) => !row.paid,
  Pagas: (row: BillOfMonth) => row.paid,
} as const;

type Filter = keyof typeof FILTERS;

const FILTER_LABELS: Filter[] = ["Todas", "A pagar", "Pagas"];

const MAX_ROWS = 5;

const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

const captionOf = (row: BillOfMonth) => {
  if (row.is_card) return `Fatura · vence dia ${dayMonth(row.due_date)}`;
  return `${row.overdue ? "Venceu" : "Vence"} dia ${dayMonth(row.due_date)}`;
};

/** Bills of the month by due date, filter chips, inline Pagar; a month error belongs to the hero. */
export const BillsCard = ({ month }: { month: string }) => {
  const monthQuery = useMonth(month);
  const [filter, setFilter] = useState<Filter>("Todas");
  const [paying, setPaying] = useState<BillOfMonth | null>(null);

  if (monthQuery.isError) return null;
  if (!monthQuery.data) return <Skeleton height={320} />;

  const rows = [...monthQuery.data.bills_of_month].sort((left, right) => left.due_date.localeCompare(right.due_date));
  if (rows.length === 0) return null;
  const toPay = rows.filter((row) => !row.paid).length;
  const shown = rows.filter(FILTERS[filter]);

  return (
    <Card>
      <SectionHeader
        title="Contas do mês"
        caption={`${rows.length} contas · ${toPay} a pagar`}
        trailing={
          <Text
            accessibilityRole="link"
            hitSlop={12}
            fontSize={14}
            lineHeight="20px"
            fontWeight="600"
            color="brand"
            onPress={() => router.push("/bills")}
          >
            Ver todas
          </Text>
        }
      />
      <XStack gap={8}>
        {FILTER_LABELS.map((label) => (
          <Chip key={label} label={label} selected={filter === label} onPress={() => setFilter(label)} />
        ))}
      </XStack>
      {shown.length === 0 ? (
        <Text fontSize={14} lineHeight="20px" color="mutedForeground">
          {filter === "Pagas" ? "Nenhuma conta paga ainda." : "Nenhuma conta a pagar."}
        </Text>
      ) : null}
      <YStack>
        {shown.slice(0, MAX_ROWS).map((row) => (
          <ListRow
            key={row.bill_id}
            icon={row.icon}
            color={row.color}
            title={row.name}
            caption={captionOf(row)}
            tint={row.overdue ? "overdue" : undefined}
            trailing={
              <YStack items="flex-end" gap={4}>
                <XStack items="center" gap={4}>
                  {row.variable && !row.paid ? <Text color="mutedForeground">≈</Text> : null}
                  <Money amount={row.amount} />
                </XStack>
                {row.is_card ? null : <BillPayPill row={row} name={row.name} onPayVariable={setPaying} />}
              </YStack>
            }
          />
        ))}
      </YStack>
      {paying ? <PayAmountSheet row={paying} onClose={() => setPaying(null)} /> : null}
    </Card>
  );
};
