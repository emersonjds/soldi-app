import { type DraftRow, type MonthAhead, monthsAhead, withDraft } from "@/entities/forecast/months-ahead";
import type { Schemas } from "@/shared/api/client";
import { repeatDates } from "@/shared/lib/date";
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

const isNegative = (month: MonthAhead) => month.low !== null && cents(month.low) < 0;

/** The 12 months before and after `rows`; the first month the purchase takes below zero and the tightest month after it. */
export const simulate = (forecast: Schemas["Forecast"], rows: DraftRow[], bounds: TierBounds) => {
  const before = monthsAhead(forecast, 12);
  const after = monthsAhead({ ...forecast, days: withDraft(forecast.days, rows, bounds) }, 12);
  const firstRed = after.find((month, index): month is KnownMonth => isNegative(month) && !isNegative(before[index]));
  const known = after.filter((month): month is KnownMonth => month.low !== null);
  const tightest =
    known.length === 0 ? null : known.reduce((low, month) => (cents(month.low) < cents(low.low) ? month : low));
  return { before, after, firstRed, tightest };
};
