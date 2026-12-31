import { addMonths, dayMonthSeen } from "@/shared/lib/date";

import { type BillOfMonth, isScheduled } from "./model";

export type FaturaStatus = "Aberta" | "Fechada" | "Paga" | "Vencida" | `Marcada para ${string}`;

/** A day past the month's end falls on its last day. */
export const dayIn = (month: string, day: number) => {
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
};

/** D28, the inverse of web `faturaDue`: the fatura due in `month` closes that month only when due after closing. */
export const faturaDates = (month: string, closingDay: number, dueDay: number) => ({
  closes: dayIn(dueDay > closingDay ? month : addMonths(month, -1), closingDay),
  due: dayIn(month, dueDay),
});

/** Paid and overdue come from the month's row (the server's); a spend on the closing day already joins the next fatura. */
export const faturaStatus = (
  row: Pick<BillOfMonth, "paid" | "overdue" | "due_date" | "payment_date"> | undefined,
  closes: string,
  today: string,
): FaturaStatus => {
  if (row?.payment_date && isScheduled(row, today))
    return `Marcada para ${dayMonthSeen(row.payment_date, row.due_date)}`;
  if (row?.paid) return "Paga";
  if (row?.overdue) return "Vencida";
  return today < closes ? "Aberta" : "Fechada";
};
