import { useQueryClient } from "@tanstack/react-query";

import type { Schemas } from "@/shared/api/client";
import { nearMonth, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

import { faturaDue } from "./fatura";
import { billsQuery, faturaQuery } from "./queries";

type Purchase = Pick<Schemas["Transaction"], "date" | "amount" | "card_id">;

type Target = { cardId: string; due: string };

/** Ported from web: after a card purchase is written, tells the new total of each fatura settled in full it moved. No `before`: added; no `after`: deleted. */
export const useFaturaChange = () => {
  const client = useQueryClient();

  const faturaOf = (purchase: Purchase | undefined): Target | undefined => {
    const card = client.getQueryData(billsQuery.queryKey)?.find(({ id }) => id === purchase?.card_id);
    if (!purchase || card?.closing_day == null) return undefined;
    return { cardId: card.id, due: faturaDue(purchase.date, card.closing_day, card.due_day) };
  };

  const settledTotal = async ({ cardId, due }: Target) => {
    const today = todayISO();
    const fatura = await client
      .fetchQuery({ ...faturaQuery(due.slice(0, 7), cardId), retry: false })
      .catch(() => undefined);
    if (!fatura) return [];
    const paid = cents(fatura.paid);
    const inFull = paid >= cents(fatura.total) && (paid > 0 || due <= today);
    return inFull ? [`Fatura de ${nearMonth(due, today)} passou para ${formatBRL(fatura.total)}`] : [];
  };

  return async (before?: Purchase, after?: Purchase) => {
    const [from, to] = [faturaOf(before), faturaOf(after)];
    const isSame = from?.cardId === to?.cardId && from?.due === to?.due;
    if (isSame && before?.amount === after?.amount) return;
    const moved = [from, isSame ? undefined : to].filter((target) => target !== undefined);
    const totals = (await Promise.all(moved.map(settledTotal))).flat();
    // Another toast with a pending action would send it early if this one took its place.
    const { toast, show } = useToastStore.getState();
    if (totals.length > 0 && !toast?.onUndo) show({ message: totals.join(". ") });
  };
};
