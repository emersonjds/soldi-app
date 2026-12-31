import { Pressable } from "react-native";

import type { Schemas } from "@/shared/api/client";
import { nearMonth, todayISO } from "@/shared/lib/date";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";

const KIND_LABEL: Record<Schemas["CategoryKind"], string> = { income: "Entrada", bill: "Conta", daily: "Diário" };

const OPEN_LABEL: Record<Schemas["RepeatEvery"], string> = {
  day: "Todo dia",
  week: "Toda semana",
  month: "Todo mês",
  year: "Todo ano",
};

/** `↻ 3/12`, or the step of an open series (`↻ Todo mês`). */
export const seriesBadge = (series: Schemas["TransactionSeries"]) =>
  `↻ ${series.open_ended ? OPEN_LABEL[series.every] : `${series.position}/${series.total}`}`;

const captionOf = ({ kind, series }: Schemas["Transaction"]) =>
  series ? `${KIND_LABEL[kind]} · ${seriesBadge(series)}` : KIND_LABEL[kind];

/** D69: the month a payment settles, when it is not the month of its date. */
const settledCaption = ({ bill_month, category, date }: Schemas["Transaction"]) =>
  bill_month && !date.startsWith(bill_month)
    ? ` · ${category.is_card_group ? "Fatura" : "Conta"} de ${nearMonth(bill_month, date)}`
    : "";

const toneOf = ({ kind }: Schemas["Transaction"], future: boolean) => {
  if (future) return "muted";
  return kind === "income" ? "income" : "neutral";
};

type TransactionRowProps = {
  transaction: Schemas["Transaction"];
  onPress?: (transaction: Schemas["Transaction"]) => void;
};

/** One lançamento: note or category name, kind caption with the series badge; a future date is muted "Previsto". */
export const TransactionRow = ({ transaction, onPress }: TransactionRowProps) => {
  const future = transaction.date > todayISO();
  const row = (
    <ListRow
      icon={transaction.category.icon}
      color={transaction.category.color}
      title={transaction.note || transaction.category.name}
      caption={`${future ? "Previsto" : captionOf(transaction)}${settledCaption(transaction)}`}
      muted={future}
      trailing={<Money amount={transaction.amount} tone={toneOf(transaction, future)} />}
    />
  );
  if (!onPress) return row;
  return (
    <Pressable
      testID="transaction-row"
      accessibilityRole="button"
      className="active:bg-muted"
      onPress={() => onPress(transaction)}
    >
      {row}
    </Pressable>
  );
};
