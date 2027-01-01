import { useQueryClient } from "@tanstack/react-query";

import { monthQuery } from "@/entities/month/@x/bill";
import type { Schemas } from "@/shared/api/client";
import { nearDay, nearMonth, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

import { faturaDue } from "./fatura";
import { billsQuery, faturaQuery } from "./queries";

type Purchase = Pick<Schemas["Transaction"], "date" | "amount" | "card_id">;

type Target = { card: Schemas["Bill"]; due: string };

const READ_WAIT_MS = 2_000;

/** Undefined when the read fails or outlasts the wait; offline, a query stays paused instead of failing. */
const inTime = <Data>(read: Promise<Data>) =>
  Promise.race([
    read.catch(() => undefined),
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), READ_WAIT_MS)),
  ]);

/** Another toast with a pending action would send it early if this one took its place. */
const say = (message: string) => {
  const { toast, show } = useToastStore.getState();
  if (!toast?.onUndo) show({ message });
};

const faturaName = (due: string) => `Fatura de ${nearMonth(due, todayISO())}`;

/** The new total of a fatura settled in full. */
const settledTotal = ({ total, paid }: Pick<Schemas["CardFatura"], "total" | "paid">, due: string) => {
  const inFull = cents(paid) >= cents(total) && (cents(paid) > 0 || due <= todayISO());
  return inFull ? `${faturaName(due)} passou para ${formatBRL(total)}` : undefined;
};

/** Ported from web: what a card purchase did to its fatura, read after the write. */
export const useFaturaChange = () => {
  const client = useQueryClient();

  const faturaOf = (purchase: Purchase | undefined): Target | undefined => {
    const card = client.getQueryData(billsQuery.queryKey)?.find(({ id }) => id === purchase?.card_id);
    if (!purchase || card?.closing_day == null) return undefined;
    return { card, due: faturaDue(purchase.date, card.closing_day, card.due_day) };
  };

  /** A read already in flight may predate the save, and `fetchQuery` would join it. */
  const readFatura = async ({ card, due }: Target) => {
    const query = faturaQuery(due.slice(0, 7), card.id);
    await client.cancelQueries({ queryKey: query.queryKey });
    return client.fetchQuery({ ...query, retry: false });
  };

  const readMonth = async (month: string) => {
    const query = monthQuery(month);
    await client.cancelQueries({ queryKey: query.queryKey, exact: true });
    return client.fetchQuery({ ...query, retry: false });
  };

  /** D71: one sentence for a purchase just added; nothing off a card. */
  const joined = async (purchase: Purchase) => {
    const target = faturaOf(purchase);
    if (!target) return;
    const { card, due } = target;
    const [fatura, view] = await Promise.all([inTime(readFatura(target)), inTime(readMonth(due.slice(0, 7)))]);
    const signedOut = !client.getQueryData(billsQuery.queryKey);
    if (signedOut) return;
    const today = todayISO();
    const settled = fatura && settledTotal(fatura, due);
    const row = view?.bills_of_month.find(({ bill_id, due_date }) => bill_id === card.id && due_date === due);
    const leaves = settled ? row?.payment_date : row?.due_date;
    const leavesWhole = row && !row.skipped && row.paid === Boolean(settled);
    const day = leavesWhole && leaves && leaves > today ? `Sai do saldo dia ${nearDay(leaves, today)}.` : undefined;
    if (settled) return say(day ? `${settled}. ${day}` : settled);
    const total = fatura && due > today ? `${faturaName(due)}: ${formatBRL(fatura.total)}.` : undefined;
    say([`Anotado no ${card.name}.`, total, day].filter(Boolean).join(" "));
  };

  /** The new total of each fatura settled in full that an edit or, without `after`, a deletion moved. */
  const changed = async (before: Purchase, after?: Purchase) => {
    const [from, to] = [faturaOf(before), faturaOf(after)];
    const isSame = from?.card.id === to?.card.id && from?.due === to?.due;
    if (isSame && before.amount === after?.amount) return;
    const moved = [from, isSame ? undefined : to].filter((target) => target !== undefined);
    const totals = await Promise.all(
      moved.map(async (target) => {
        const fatura = await readFatura(target).catch(() => undefined);
        return fatura && settledTotal(fatura, target.due);
      }),
    );
    const message = totals.filter(Boolean).join(". ");
    if (message) say(message);
  };

  return { joined, changed };
};
