import type { Schemas } from "@/shared/api/client";
import { addMonths, dayMonth, dayMonthSeen, monthName, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";

import { type BillOfMonth, isScheduled } from "./model";

export type FaturaStatus = "Paga" | `Marcada para ${string}`;

/** A day past the month's end falls on its last day. */
export const dayIn = (month: string, day: number) => {
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
};

/** D28, the inverse of `faturaDue`: the fatura due in `month` closes that month only when due after closing. */
export const faturaCloses = (month: string, closingDay: number, dueDay: number) =>
  dayIn(dueDay > closingDay ? month : addMonths(month, -1), closingDay);

/** D28: the due date of the fatura a purchase on `date` joins; one made on the closing day joins the next. */
export const faturaDue = (date: string, closingDay: number, dueDay: number) => {
  const month = date.slice(0, 7);
  const closes = date < dayIn(month, closingDay) ? month : addMonths(month, 1);
  return dayIn(dueDay > closingDay ? closes : addMonths(closes, 1), dueDay);
};

type PaidRow = Pick<BillOfMonth, "paid" | "due_date" | "payment_date">;

/** Undefined while its day is ahead: open or closed, there is nothing for the person to do. */
export const faturaStatus = (row: PaidRow | undefined, today = todayISO()): FaturaStatus | undefined => {
  if (!row?.paid) return undefined;
  return row.payment_date && isScheduled(row, today)
    ? `Marcada para ${dayMonthSeen(row.payment_date, row.due_date)}`
    : "Paga";
};

/** What the fatura screen says under the total. */
export const faturaLine = (
  { month, total, paid }: Pick<Schemas["CardFatura"], "month" | "total" | "paid">,
  row: PaidRow & Pick<BillOfMonth, "skipped">,
  today = todayISO(),
) => {
  const toNext = `para a fatura de ${monthName(addMonths(month, 1))}`;
  if (row.skipped) return `${formatBRL(total)} foi ${toNext}`;
  const status = faturaStatus(row, today);
  const left = cents(total) - cents(paid);
  if (cents(paid) > 0 && left > 0)
    return `${isScheduled(row, today) ? `${status}:` : "Pagou"} ${formatBRL(paid)} · ${formatBRL(fromCents(left))} vai ${toNext}`;
  return status ?? `Entra dia ${dayMonth(row.due_date)}`;
};
