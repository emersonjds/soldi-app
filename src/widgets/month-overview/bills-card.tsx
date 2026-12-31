import { type Href, router } from "expo-router";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { type BillOfMonth, isSettled, paymentCaption } from "@/entities/bill/model";
import { useMonth } from "@/entities/month/model";
import { BillPayPill } from "@/features/pay-bill/ui";
import { monthName, nearMonth } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { Icon } from "@/shared/ui/icon";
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

/** A paid conta opens its payment, listed under the month it was paid; undefined until the server names that entry. */
const hrefOf = (row: BillOfMonth): Href | undefined => {
  const params = { id: row.bill_id, month: row.due_date.slice(0, 7) };
  if (row.is_card) return { pathname: "/cards/[id]", params };
  if (!row.paid) return { pathname: "/bills/[id]/pay", params };
  if (!row.transaction_id || !row.payment_date) return undefined;
  return { pathname: "/transaction/[id]", params: { id: row.transaction_id, month: row.payment_date.slice(0, 7) } };
};

const BillRow = ({ row, month }: { row: BillOfMonth; month: string }) => {
  const dueMonth = row.due_date.slice(0, 7);
  const spokenName = dueMonth === month ? row.name : `${row.name} de ${nearMonth(dueMonth, month)}`;
  const href = hrefOf(row);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${row.is_card ? "Ver fatura" : "Abrir"} ${spokenName}`}
      className="active:bg-muted"
      disabled={!href}
      onPress={() => href && router.push(href)}
    >
      <ListRow
        icon={row.icon}
        color={row.color}
        title={row.name}
        caption={row.skipped ? undefined : captionOf(row, month)}
        muted={row.skipped}
        tint={row.overdue && !row.skipped ? "overdue" : undefined}
        trailing={
          <View className="items-end gap-1">
            <View className="flex-row items-center gap-1">
              {row.variable && !row.paid ? <Text className="text-muted-foreground">≈</Text> : null}
              <Money amount={row.amount} />
            </View>
            {row.is_card || row.skipped ? null : <BillPayPill row={row} name={spokenName} />}
          </View>
        }
      />
    </Pressable>
  );
};

const rowKey = (row: BillOfMonth) => `${row.bill_id}|${row.due_date}`;

/** The contas deleted from this month only, behind a line closed by default. */
const RemovedBills = ({ rows, month }: { rows: BillOfMonth[]; month: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-11 flex-row items-center justify-between gap-2 active:bg-muted"
        onPress={() => setOpen(!open)}
      >
        <Text className="flex-1 text-body-md text-muted-foreground">
          {`Fora do saldo de ${monthName(month)} (${rows.length})`}
        </Text>
        <Icon as={ChevronDown} size={16} className={cn("text-muted-foreground", open && "rotate-180")} />
      </Pressable>
      {open ? rows.map((row) => <BillRow key={rowKey(row)} row={row} month={month} />) : null}
    </View>
  );
};

/** Bills of the month by due date, filter chips, inline Pagar; a month error belongs to the hero. */
export const BillsCard = ({ month }: { month: string }) => {
  const monthQuery = useMonth(month);
  const [filter, setFilter] = useState<Filter>("Todas");
  const pendingIds = useToastStore((state) => state.pendingIds);

  if (monthQuery.isError) return null;
  if (!monthQuery.data) return <Skeleton className="h-80" />;

  const kept = monthQuery.data.bills_of_month
    .filter((row) => !pendingIds.has(row.bill_id) && !(row.transaction_id && pendingIds.has(row.transaction_id)))
    .filter((row) => !row.skipped || row.due_date.startsWith(month))
    .sort((left, right) => left.due_date.localeCompare(right.due_date));
  if (kept.length === 0) return null;
  const rows = kept.filter((row) => !row.skipped);
  const removed = kept.filter((row) => row.skipped);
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
      {rows.length > 0 && shown.length === 0 ? (
        <Text className="text-body-md text-muted-foreground">
          {filter === "Pagas" ? "Nenhuma conta paga ainda." : "Nenhuma conta a pagar."}
        </Text>
      ) : null}
      <View>
        {shown.slice(0, MAX_ROWS).map((row) => (
          <BillRow key={rowKey(row)} row={row} month={month} />
        ))}
      </View>
      {removed.length > 0 ? <RemovedBills rows={removed} month={month} /> : null}
    </Card>
  );
};
