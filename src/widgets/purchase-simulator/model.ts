import { type DraftRow, type MonthAhead, monthsAhead, withDraft } from "@/entities/forecast/months-ahead";
import type { Schemas } from "@/shared/api/client";
import { addMonths, monthName, repeatDates } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, type TierBounds } from "@/shared/lib/tier";

type KnownMonth = Extract<MonthAhead, { low: string }>;

/** D16 rule 3 in whole cents, the server's `installment_amounts`: `total / count` truncated, the last takes the remainder. */
const installmentCents = (total: number, count: number) => {
  const each = Math.trunc(total / count);
  return [...Array.from({ length: count - 1 }, () => each), total - each * (count - 1)];
};

/** The purchase as negative cents per parcela, one a month from `date`; ported from web's `draftRows`. */
export const draftRows = ({ amountCents, date, count }: { amountCents: number; date: string; count: number }) => {
  const parts = installmentCents(amountCents, count);
  return [date, ...repeatDates(date, count)].map((on, index): DraftRow => ({ date: on, cents: -parts[index] }));
};

/** `10× R$ 100,00 (última R$ 100,01)`; the last parcela only when the remainder changes it. */
export const parcelasHelper = (amountCents: number, count: number) => {
  const parts = installmentCents(amountCents, count);
  const each = `${count}× ${formatBRL(fromCents(parts[0]))}`;
  const last = parts[count - 1];
  return last === parts[0] ? each : `${each} (última ${formatBRL(fromCents(last))})`;
};

/** The 12 months before and after `rows` and the tightest month after it; the chart reads these. */
export const simulate = (forecast: Schemas["Forecast"], rows: DraftRow[], bounds: TierBounds) => {
  const before = monthsAhead(forecast, 12);
  const after = monthsAhead({ ...forecast, days: withDraft(forecast.days, rows, bounds) }, 12);
  const known = after.filter((month): month is KnownMonth => month.low !== null);
  const tightest =
    known.length === 0 ? null : known.reduce((low, month) => (cents(month.low) < cents(low.low) ? month : low));
  return { before, after, tightest };
};

type ForecastDay = Schemas["ForecastDay"];

const lowest = (days: ForecastDay[]) =>
  days.reduce((low, day) => (cents(day.projected_balance) < cents(low.projected_balance) ? day : low));

const monthsBetween = (from: string, to: string) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

/** `2027-03` → `Março`. */
const monthOnly = (month: string) => `${monthName(month)[0].toUpperCase()}${monthName(month).slice(1)}`;
/** `2027-03` → `Março/2027`. */
const monthSlashYear = (month: string) => `${monthOnly(month)}/${month.slice(0, 4)}`;

/** Today's month through the last parcela's, inside the forecast; ported from web's `projectMonths`. */
const projectMonths = ({ today, days }: Schemas["Forecast"], rows: DraftRow[], bounds: TierBounds) => {
  const after = withDraft(days, rows, bounds);
  const first = today.slice(0, 7);
  const count = monthsBetween(first, rows[rows.length - 1].date) + 1;
  return Array.from({ length: count }, (_, offset) => addMonths(first, offset)).flatMap((month) => {
    const at = days.flatMap((day, position) => (day.date.startsWith(month) ? [position] : []));
    if (at.length === 0) return [];
    const low = lowest(at.map((position) => after[position]));
    const negative = cents(low.projected_balance) < 0;
    const wasNegative = cents(lowest(at.map((position) => days[position])).projected_balance) < 0;
    return [{ month, low, red: negative && !wasNegative, alreadyRed: negative && wasNegative }];
  });
};

/** The forecast's last month when a parcela lands after it; null when every parcela lands inside. */
const projectedUntil = ({ days }: Schemas["Forecast"], rows: DraftRow[]) => {
  const last = days.at(-1)?.date.slice(0, 7);
  return last && rows.some((row) => row.date.slice(0, 7) > last) ? last : null;
};

/** web's budget verdict over today's month through the last parcela's: `first` is the first month the purchase turns red; null with no day to project. */
export const verdict = (forecast: Schemas["Forecast"], rows: DraftRow[], bounds: TierBounds) => {
  const months = projectMonths(forecast, rows, bounds);
  if (months.length === 0) return null;
  const first = months.find((month) => month.red);
  const until = projectedUntil(forecast, rows);
  const fits = until
    ? `Até ${monthSlashYear(until)}, nenhum mês fica no vermelho.`
    : "Cabe no orçamento: nenhum mês fica no vermelho.";
  return {
    first: first?.month ?? null,
    title: first
      ? `Em ${monthOnly(first.month)} você fica no vermelho: ${formatBRL(first.low.projected_balance)}`
      : fits,
    notes: [
      ...(until ? [`As parcelas depois de ${monthSlashYear(until)} ficam fora da projeção.`] : []),
      ...months
        .filter((month) => month.alreadyRed)
        .map(
          (month) =>
            `${monthOnly(month.month)} já estava no vermelho sem a compra; com ela, o menor saldo vai a ${formatBRL(month.low.projected_balance)}.`,
        ),
    ],
  };
};
