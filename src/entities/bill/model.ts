import { type Query, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { dayMonthSeen, monthLong, monthName, todayISO } from "@/shared/lib/date";
import { setPending, useToastStore } from "@/shared/ui/undo-toast";

import { billsQuery } from "./queries";
import { scheduleReplan } from "./reminder-service";

export type Bill = Schemas["Bill"];
export type BillOfMonth = Schemas["BillOfMonth"];

/** Paused bills included; cards (D28, a closing day) belong to the Cartões screen. A bill pending a delete stays out. */
export const useBills = () => {
  const pendingIds = useToastStore((state) => state.pendingIds);
  return useQuery({
    ...billsQuery,
    select: (bills) => bills.filter((bill) => bill.closing_day == null && !pendingIds.has(bill.id)),
  });
};

export type Card = Bill & { closing_day: number };

/** D28: a card is a bill with a closing day, created and edited like any bill. */
export const useCards = () =>
  useQuery({
    ...billsQuery,
    select: (bills) =>
      bills.flatMap((bill): Card[] => (bill.closing_day == null ? [] : [{ ...bill, closing_day: bill.closing_day }])),
  });

/** Under `["month", month]`, so every bill and entry mutation refreshes it (web SOL-119). */
export const useFatura = (month: string, cardId: string) =>
  useQuery({
    queryKey: ["month", month, "fatura", cardId],
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/api/months/{month}/faturas/{card_id}", { params: { path: { month, card_id: cardId } } }),
      ),
  });

// A bill changes the projection of every month it falls in; a payment is a transaction.
const refresh = async (client: QueryClient) => {
  await Promise.all(
    ["bills", "month", "transactions", "transaction-count", "forecast", "report", "cofrinhos"].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );
  scheduleReplan(client);
};

export const useCreateBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["CreateBill"]) => dataOrThrow(await api.POST("/api/bills", { body })),
    onSettled: () => refresh(client),
  });
};

export const useUpdateBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Schemas["UpdateBill"] & { id: string }) =>
      dataOrThrow(await api.PATCH("/api/bills/{id}", { params: { path: { id } }, body })),
    onSettled: () => refresh(client),
  });
};

/**
 * Archives the bill (a card has no pause, D28); an archived card's unpaid faturas stay payable. `onDeleted` runs
 * before the refetch; a bill hidden while its undo toast showed comes back (or stays gone) once it settles.
 */
export const useDeleteBill = (onDeleted?: () => void, onError?: (error: Error) => void) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => okOrThrow(await api.DELETE("/api/bills/{id}", { params: { path: { id } } })),
    onSuccess: onDeleted,
    onError,
    onSettled: async (_result, _error, id) => {
      await refresh(client);
      setPending([id], false);
    },
  });
};

type Payment = { billId: string; month: string };

/** D69: a payment dated after today; its amount is still to leave the account. */
export const isScheduled = ({ paid, payment_date }: Pick<BillOfMonth, "paid" | "payment_date">, today = todayISO()) =>
  paid && payment_date != null && payment_date > today;

export const isSettled = (row: Pick<BillOfMonth, "paid" | "payment_date">, today = todayISO()) =>
  row.paid && !isScheduled(row, today);

const settlementCaption = (row: BillOfMonth, month: string) => {
  const { due_date } = row;
  if (!row.paid) return `Dia ${Number(due_date.slice(8, 10))} · entra sozinha`;
  const paidOn = row.payment_date ?? due_date;
  const day = dayMonthSeen(paidOn, month);
  if (!isScheduled(row))
    return paidOn.startsWith(due_date.slice(0, 7)) ? `Pago dia ${Number(paidOn.slice(8, 10))}` : `Paga em ${day}`;
  if (due_date.startsWith(month)) return `Marcada para ${day}`;
  const dueMonth = due_date.startsWith(month.slice(0, 4)) ? monthName(due_date) : monthLong(due_date);
  return `${row.is_card ? "Fatura" : "Conta"} de ${dueMonth} · Marcada para ${day}`;
};

/** D72: the server settles every row on its due day, so the caption says when it does or when it did, seen from `month`. */
export const rowCaption = (row: BillOfMonth, month: string) => {
  if (row.skipped && row.installment) return `Parcela ${row.installment}/${row.installments} · fora do saldo`;
  if (row.skipped) return `Fora do saldo de ${monthName(row.due_date)}`;
  return `${settlementCaption(row, month)}${row.variable ? " · valor variável" : ""}`;
};

/** D72: once its due day comes a payment stays; one dated ahead can still be taken back. */
export const canUndoPayment = (row: BillOfMonth) => isScheduled(row) || row.due_date > todayISO();

/** Web `payDateFor`: today inside the row's month, else the row's due date. */
export const payDateOf = (row: BillOfMonth) => {
  const today = todayISO();
  return today.startsWith(row.due_date.slice(0, 7)) ? today : row.due_date;
};

/**
 * Rewrites one row in every cached month that shows it (a carried row sits in the next month too) and hands back
 * how to undo it. The undo puts back only that row, so another payment still in flight keeps its own.
 */
const patchRow = async (
  client: QueryClient,
  { billId, month }: Payment,
  patch: (row: BillOfMonth) => Partial<BillOfMonth>,
) => {
  // `["month", month]` only: a fatura sits under it too and is no MonthView.
  const filters = { queryKey: ["month"], predicate: (query: Query) => query.queryKey.length === 2 };
  const isTarget = (row: BillOfMonth) => row.bill_id === billId && row.due_date.startsWith(month);
  const rewrite = (view: Schemas["MonthView"] | undefined, toRow: (row: BillOfMonth) => BillOfMonth) =>
    view && { ...view, bills_of_month: view.bills_of_month.map((row) => (isTarget(row) ? toRow(row) : row)) };

  await client.cancelQueries(filters);
  const previous = client.getQueriesData<Schemas["MonthView"]>(filters);
  client.setQueriesData<Schemas["MonthView"]>(filters, (view) => rewrite(view, (row) => ({ ...row, ...patch(row) })));
  return () => {
    for (const [queryKey, view] of previous) {
      const original = view?.bills_of_month.find(isTarget);
      if (original) client.setQueryData<Schemas["MonthView"]>(queryKey, (current) => rewrite(current, () => original));
    }
  };
};

// The API sends a paid row's payment, not its fatura's total nor that its month was removed.
const rowsBeforePaying = new Map<string, BillOfMonth>();
const paymentKey = ({ billId, month }: Payment) => `${billId}|${month}`;

/** `undo`: books an undone payment again, so the row seen before it still holds. `amount` omitted: the API pays the month's own amount, then the bill's (a card has none). `month` is the one it settles; `date` defaults to today and may sit in another. */
export const usePayBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      billId,
      month,
      amount,
      date = todayISO(),
    }: Payment & Partial<Schemas["PayBill"]> & { undo?: boolean }) =>
      dataOrThrow(
        await api.POST("/api/bills/{id}/pay", {
          params: { path: { id: billId }, query: { month } },
          body: { date, amount },
        }),
      ),
    onMutate: (payment) =>
      patchRow(client, payment, (row) => {
        if (!payment.undo || row.is_card) rowsBeforePaying.set(paymentKey(payment), row);
        return {
          paid: true,
          skipped: false,
          payment_date: payment.date ?? todayISO(),
          lands_on: null,
          amount: payment.amount ?? row.amount,
        };
      }),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

export const useUnpayBill = () => {
  const client = useQueryClient();
  return useMutation({
    /** False when the payment is undone but its month, removed before it, did not leave again. */
    mutationFn: async ({ billId, month }: Payment) => {
      okOrThrow(await api.DELETE("/api/bills/{id}/pay", { params: { path: { id: billId }, query: { month } } }));
      const before = rowsBeforePaying.get(paymentKey({ billId, month }));
      // The API takes no month of a card: its removed fatura leaves again by itself.
      if (!before?.skipped || before.is_card) return true;
      return api
        .PUT("/api/bills/{id}/months/{month}", { params: { path: { id: billId, month } }, body: monthStateOf(before) })
        .then(
          ({ response }) => response.ok,
          () => false,
        );
    },
    onMutate: (payment) =>
      patchRow(client, payment, (row) => {
        const before = rowsBeforePaying.get(paymentKey(payment));
        const skipped = before?.skipped || row.due_date <= todayISO();
        return {
          paid: false,
          payment_date: null,
          transaction_id: null,
          skipped,
          adjusted: skipped && before ? before.adjusted : row.adjusted,
          amount: before && (row.is_card || skipped) ? before.amount : row.amount,
        };
      }),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

/** D56: what one month of a bill holds of its own; `{ amount: null, skipped: false }` is the bill's normal month. */
export type MonthState = { amount: string | null; skipped: boolean };

export const monthStateOf = (row: BillOfMonth): MonthState => ({
  amount: row.adjusted ? row.amount : null,
  skipped: row.skipped,
});

/** `normal`: the bill's own amount, shown at once when the month goes back to it. `failure`: `onError`'s copy for this change. */
export type MonthChange = Payment & MonthState & { normal?: string; failure?: string };

/**
 * `onError` lives on the hook: the change fires as the sheet that asked for it closes. Only `month` changes.
 * Scoped per bill month: Desfazer queues behind the change it undoes.
 */
export const useSetBillMonth = (
  { billId, month }: { billId: string; month: string },
  onError: (error: Error, change: MonthChange) => void,
) => {
  const client = useQueryClient();
  return useMutation({
    scope: { id: `${billId}|${month}` },
    mutationFn: async ({ billId, month, amount, skipped }: MonthChange) => {
      const params = { path: { id: billId, month } };
      if (amount === null && !skipped) return okOrThrow(await api.DELETE("/api/bills/{id}/months/{month}", { params }));
      return okOrThrow(await api.PUT("/api/bills/{id}/months/{month}", { params, body: { amount, skipped } }));
    },
    onMutate: (change) =>
      patchRow(client, change, (row) => ({
        amount: change.amount ?? change.normal ?? row.amount,
        adjusted: change.amount !== null,
        skipped: change.skipped,
        ...(change.skipped && { lands_on: null }),
      })),
    onError: (error, change, rollback) => {
      rollback?.();
      onError(error, change);
    },
    onSettled: () => refresh(client),
  });
};
