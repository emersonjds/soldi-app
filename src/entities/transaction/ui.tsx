import type { Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";

const KIND_LABEL: Record<Schemas["CategoryKind"], string> = { income: "Entrada", bill: "Conta", daily: "Diário" };

const OPEN_LABEL: Record<Schemas["RepeatEvery"], string> = {
  day: "Todo dia",
  week: "Toda semana",
  month: "Todo mês",
  year: "Todo ano",
};

const captionOf = ({ kind, series }: Schemas["Transaction"]) => {
  if (!series) return KIND_LABEL[kind];
  const badge = series.open_ended ? OPEN_LABEL[series.every] : `${series.position}/${series.total}`;
  return `${KIND_LABEL[kind]} · ↻ ${badge}`;
};

const toneOf = ({ kind }: Schemas["Transaction"], future: boolean) => {
  if (future) return "muted";
  return kind === "income" ? "income" : "neutral";
};

/** One lançamento: note or category name, kind caption with the series badge; a future date is muted "Previsto". */
export const TransactionRow = ({ transaction }: { transaction: Schemas["Transaction"] }) => {
  const future = transaction.date > todayISO();
  return (
    <ListRow
      icon={transaction.category.icon}
      color={transaction.category.color}
      title={transaction.note || transaction.category.name}
      caption={future ? "Previsto" : captionOf(transaction)}
      muted={future}
      trailing={<Money amount={transaction.amount} tone={toneOf(transaction, future)} />}
    />
  );
};
