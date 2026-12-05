import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";

export type Bill = Schemas["Bill"];
export type BillOfMonth = Schemas["BillOfMonth"];

/** Paused bills included; cards (D28, a closing day) belong to the Cartões screen. */
export const useBills = () =>
  useQuery({
    queryKey: ["bills"],
    queryFn: async () => dataOrThrow(await api.GET("/api/bills", { params: { query: { include_inactive: true } } })),
    select: (bills) => bills.filter((bill) => bill.closing_day == null),
  });

// A bill changes the projection of every month it falls in; a payment is a transaction.
const refresh = (client: QueryClient) =>
  Promise.all(
    ["bills", "month", "transactions", "transaction-count", "forecast", "report", "cofrinhos"].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );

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

type Payment = { billId: string; month: string };

/**
 * Rewrites one row in every cached month that shows it (a carried row sits in the next month too) and hands back
 * how to undo it. The undo puts back only that row, so another payment still in flight keeps its own.
 */
const patchRow = async (
  client: QueryClient,
  { billId, month }: Payment,
  patch: (row: BillOfMonth) => Partial<BillOfMonth>,
) => {
  const filters = { queryKey: ["month"] };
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

/** `amount` omitted: the API pays the month's own amount, then the bill's. */
export const usePayBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ billId, month, amount }: Payment & Pick<Schemas["PayBill"], "amount">) =>
      dataOrThrow(
        await api.POST("/api/bills/{id}/pay", {
          params: { path: { id: billId }, query: { month } },
          body: { date: todayISO(), amount },
        }),
      ),
    onMutate: (payment) =>
      patchRow(client, payment, (row) => ({
        paid: true,
        overdue: false,
        lands_on: null,
        amount: payment.amount ?? row.amount,
      })),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

export const useUnpayBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ billId, month }: Payment) =>
      okOrThrow(await api.DELETE("/api/bills/{id}/pay", { params: { path: { id: billId }, query: { month } } })),
    onMutate: (payment) =>
      patchRow(client, payment, (row) => ({
        paid: false,
        transaction_id: null,
        overdue: row.due_date < todayISO(),
      })),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};
