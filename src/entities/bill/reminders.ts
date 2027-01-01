import { addDays } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";

import type { Bill, BillOfMonth } from "./model";

export type ReminderTiming = "day-before" | "due-day";

/** `url` is the route a tap opens: the pay sheet, the bills list for a group, or the card. */
export type Reminder = { date: Date; title: string; body: string; url: string };

const nineAm = (day: string) =>
  new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 9);

const reminderOf = (rows: BillOfMonth[], date: Date, timing: ReminderTiming): Reminder => {
  const when = timing === "day-before" ? "Amanhã" : "Hoje";
  if (rows.length > 1) {
    const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
    return {
      date,
      title: `${when} vencem ${rows.length} contas`,
      body: `${formatBRL(total.toFixed(2))} no total · Toque para ver`,
      url: "/bills",
    };
  }
  const [row] = rows;
  if (row.is_card)
    return {
      date,
      title: `${when} vence a fatura do ${row.name}`,
      body: `${formatBRL(row.amount)} · Toque para ver`,
      url: `/cards/${row.bill_id}`,
    };
  const title = `${when} vence: ${row.name}`;
  // D72: by the due day the server has settled the conta, and the pay sheet no longer finds it.
  if (timing === "due-day") return { date, title, body: `${formatBRL(row.amount)} · Toque para ver`, url: "/bills" };
  return {
    date,
    title,
    body: `${formatBRL(row.amount)} · Toque para pagar`,
    url: `/bills/${row.bill_id}/pay?month=${row.due_date.slice(0, 7)}`,
  };
};

/**
 * One reminder a day at 09:00 local for the unpaid bills and faturas due through the next 31 days, from tomorrow on
 * the day before and from today on the due day (the caller drops a 09:00 already past), same-day ones grouped. `monthRows` are the month views' rows: their due dates come clamped by the server, and
 * they carry paid, skipped and the amount (a card's row is its fatura).
 */
export const planReminders = (
  bills: Bill[],
  monthRows: BillOfMonth[],
  today: string,
  timing: ReminderTiming,
): Reminder[] => {
  const activeIds = new Set(bills.filter((bill) => bill.active).map((bill) => bill.id));
  const [firstDue, lastDue] = [timing === "due-day" ? today : addDays(today, 1), addDays(today, 31)];
  const rowsByDueDate = new Map<string, Map<string, BillOfMonth>>();
  for (const row of monthRows) {
    if (row.paid || row.skipped || !activeIds.has(row.bill_id)) continue;
    if (row.due_date < firstDue || row.due_date > lastDue) continue;
    if (row.is_card && Number(row.amount) <= 0) continue;
    const sameDay = rowsByDueDate.get(row.due_date) ?? new Map<string, BillOfMonth>();
    rowsByDueDate.set(row.due_date, sameDay.set(row.bill_id, row));
  }
  return [...rowsByDueDate]
    .sort(([dueDate], [otherDueDate]) => dueDate.localeCompare(otherDueDate))
    .map(([dueDate, rows]) =>
      reminderOf([...rows.values()], nineAm(timing === "day-before" ? addDays(dueDate, -1) : dueDate), timing),
    );
};
