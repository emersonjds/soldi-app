import type { ReactNode } from "react";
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

/** Economia, the parent of every cofrinho; `Resgate`, its income side, has `is_savings` too. */
export const economiaOf = (categories: Schemas["Category"][]) =>
  categories.find((category) => category.is_savings && category.kind === "bill");

/** Money put away: a bill entry on Economia or on a cofrinho under it. */
export const isDeposit = ({ kind, category }: Schemas["Transaction"], categories: Schemas["Category"][]) => {
  const economia = economiaOf(categories);
  return kind === "bill" && economia !== undefined && [category.id, category.parent_id].includes(economia.id);
};

const labelOf = (transaction: Schemas["Transaction"], categories: Schemas["Category"][]) => {
  if (transaction.cofrinho_id) return "Voltou pra conta";
  return isDeposit(transaction, categories) ? "Guardado" : KIND_LABEL[transaction.kind];
};

const captionOf = (transaction: Schemas["Transaction"], categories: Schemas["Category"][]) => {
  const label = labelOf(transaction, categories);
  return transaction.series ? `${label} · ${seriesBadge(transaction.series)}` : label;
};

/** The note, else the category: `Economia › Viagem` for a deposit, `Resgate › Viagem` for money taken back. */
const titleOf = ({ note, category, cofrinho_id }: Schemas["Transaction"], categories: Schemas["Category"][]) => {
  if (note) return note;
  const cofrinho = categories.find(({ id }) => id === cofrinho_id);
  if (cofrinho) return `${category.name} › ${cofrinho.is_savings ? "Reserva Livre" : cofrinho.name}`;
  const economia = economiaOf(categories);
  return economia && category.parent_id === economia.id ? `${economia.name} › ${category.name}` : category.name;
};

/** D69: the month a payment settles, when it is not the month of its date. */
const settledCaption = ({ bill_month, category, date }: Schemas["Transaction"]) =>
  bill_month && !date.startsWith(bill_month)
    ? ` · ${category.is_card_group ? "Fatura" : "Conta"} de ${nearMonth(bill_month, date)}`
    : "";

export const toneOf = ({ kind }: Schemas["Transaction"], future: boolean) => {
  if (future) return "muted";
  return kind === "income" ? "income" : "neutral";
};

type TransactionRowProps = {
  transaction: Schemas["Transaction"];
  /** Every category: names a cofrinho's entries; without it a deposit reads as a plain Conta. */
  categories?: Schemas["Category"][];
  /** Takes the place of the category icon. */
  mark?: ReactNode;
  onPress?: (transaction: Schemas["Transaction"]) => void;
};

/** One lançamento: its title, kind caption with the series badge; a future date is muted "Previsto". */
export const TransactionRow = ({ transaction, categories = [], mark, onPress }: TransactionRowProps) => {
  const future = transaction.date > todayISO();
  const row = (
    <ListRow
      icon={transaction.category.icon}
      color={transaction.category.color}
      mark={mark}
      title={titleOf(transaction, categories)}
      caption={`${future ? "Previsto" : captionOf(transaction, categories)}${settledCaption(transaction)}`}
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
