import { formatSentPct } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Badge } from "./badge";
import { Text } from "./text";

export type DeltaDirection = "up" | "down" | "flat" | "new";

/** Spending against last month: `new` when last month had none, nothing when the server sent no delta otherwise. */
export const deltaDirection = (deltaPct: string | null | undefined, previousAmount: string) => {
  if (deltaPct === null || deltaPct === undefined) return cents(previousAmount) === 0 ? "new" : undefined;
  if (Number(deltaPct) === 0) return "flat";
  return deltaPct.startsWith("-") ? "down" : "up";
};

const TONE = {
  up: { arrow: "▲", pill: "bg-expense-soft", text: "text-expense-text" },
  down: { arrow: "▼", pill: "bg-income-soft", text: "text-income-text" },
  flat: { arrow: "=", pill: "bg-muted", text: "text-muted-foreground" },
  new: { arrow: "", pill: "bg-brand-soft", text: "text-brand-strong" },
} as const satisfies Record<DeltaDirection, { arrow: string; pill: string; text: string }>;

/** The server's change against last month as arrow + number ("▲ 18%"), never color alone; "novo" without a last month. */
export const DeltaChip = ({ deltaPct, previousAmount }: { deltaPct?: string | null; previousAmount: string }) => {
  const direction = deltaDirection(deltaPct, previousAmount);
  if (!direction) return null;
  const tone = TONE[direction];
  const label = direction === "new" ? "novo" : `${tone.arrow} ${formatSentPct(String(deltaPct).replace("-", ""))}%`;
  return (
    <Badge variant="outline" className={cn("border-transparent", tone.pill)}>
      <Text className={cn("text-label-sm font-semibold tabular-nums", tone.text)}>{label}</Text>
    </Badge>
  );
};
