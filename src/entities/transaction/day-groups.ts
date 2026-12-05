import type { Schemas } from "@/shared/api/client";

export type DayGroup = { date: string; transactions: Schemas["Transaction"][] };

/** Newest day first; rows keep their API order inside a day. */
export const groupByDay = (transactions: Schemas["Transaction"][]): DayGroup[] => {
  const byDate = new Map<string, Schemas["Transaction"][]>();
  for (const transaction of transactions)
    byDate.set(transaction.date, [...(byDate.get(transaction.date) ?? []), transaction]);
  return [...byDate]
    .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
    .map(([date, rows]) => ({ date, transactions: rows }));
};

/** The 3 newest days up to `today`; a month with none yet (future) shows its 3 oldest. */
export const recentDays = (groups: DayGroup[], today: string) => {
  const upToToday = groups.filter((group) => group.date <= today);
  return upToToday.length > 0 ? upToToday.slice(0, 3) : groups.slice(-3);
};
