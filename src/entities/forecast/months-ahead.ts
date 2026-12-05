import type { Schemas } from "@/shared/api/client";
import { addMonths } from "@/shared/lib/date";
import { cents, type Tier } from "@/shared/lib/tier";

/** `low`: the month's lowest projected balance; it and `lowest` are null before the opening date. */
export type MonthAhead = { month: string; redDays: number } & (
  | { lowest: Tier; low: string }
  | { lowest: null; low: null }
);

/** The `count` months from today's: each one's lowest day, its tier and its red days. */
export const monthsAhead = ({ today, days }: Schemas["Forecast"], count: number): MonthAhead[] =>
  Array.from({ length: count }, (_, offset) => {
    const month = addMonths(today.slice(0, 7), offset);
    const inMonth = days.filter((day) => day.date.startsWith(month));
    if (inMonth.length === 0) return { month, lowest: null, low: null, redDays: 0 };
    const low = inMonth.reduce((lowest, day) =>
      cents(day.projected_balance) < cents(lowest.projected_balance) ? day : lowest,
    );
    return {
      month,
      lowest: low.projected_tier,
      low: low.projected_balance,
      redDays: inMonth.filter((day) => day.projected_tier === "red").length,
    };
  });
