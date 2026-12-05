import type { Schemas } from "@/shared/api/client";
import { cents, fromCents } from "@/shared/lib/tier";
import type { StackedSegment } from "@/shared/ui/stacked-bar";

export type Split = {
  /** `income` while nothing passed it, else Gastos and Guardado. */
  base: "income" | "spent";
  /** What the bar draws: the sum of the segments above zero. */
  total: string;
  segments: StackedSegment[];
};

/** D54 in whole cents: Gastos, Guardado (net of resgates) and what is left. Null without an entrada (SOL-79 §2.4). */
export const splitOf = (totals: Schemas["MonthView"]["totals"]): Split | null => {
  const income = cents(totals.income);
  const saved = cents(totals.saved);
  const free = cents(totals.performance);
  if (income === 0) return null;

  const segments: StackedSegment[] = [
    { label: "Gastos", amount: totals.spent, tone: "bills" },
    ...(saved > 0 ? [{ label: "Guardado", amount: totals.saved, tone: "saved" } satisfies StackedSegment] : []),
    ...(free > 0 ? [{ label: "Livre", amount: fromCents(free), tone: "free" } satisfies StackedSegment] : []),
  ];
  const total = fromCents(segments.reduce((sum, segment) => sum + Math.max(cents(segment.amount), 0), 0));
  return { base: free < 0 ? "spent" : "income", total, segments };
};
