import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { setPending, useToastStore } from "@/shared/ui/undo-toast";

/** `month` is `YYYY-MM`; `categoryId` narrows the list to one category. Rows pending a delete stay out. */
export const useTransactions = (month: string, categoryId?: string) => {
  const pendingIds = useToastStore((state) => state.pendingIds);
  return useQuery({
    queryKey: ["transactions", month, categoryId ?? null],
    queryFn: async () =>
      dataOrThrow(await api.GET("/api/transactions", { params: { query: { month, category_id: categoryId } } })),
    select: (rows) => rows.filter((row) => !pendingIds.has(row.id)),
  });
};

/** One cofrinho's deposits and resgates, newest first; the key sits under `transactions`, which every change refreshes. */
export const useMovements = (categoryId: string) => {
  const pendingIds = useToastStore((state) => state.pendingIds);
  return useQuery({
    queryKey: ["transactions", "movements", categoryId],
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/api/cofrinhos/{category_id}/movements", {
          params: { path: { category_id: categoryId }, query: { limit: 200 } },
        }),
      ),
    select: (rows) => rows.filter((row) => !pendingIds.has(row.id)),
  });
};

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["CreateTransaction"]) =>
      dataOrThrow(await api.POST("/api/transactions", { body })),
    onSuccess: () => void refreshLedger(queryClient),
  });
};

/** Balances carry into every later month and day; reports, cofrinhos and the forecast read the same rows. */
const refreshLedger = (queryClient: QueryClient) =>
  Promise.all(
    ["month", "transactions", "transaction-count", "report", "cofrinhos", "forecast"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );

type Target = { id: string; scope: Schemas["Scope"] };

/** Every month refreshes: a new date can move the entry, or the series, into another month. */
export const useUpdateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope, ...body }: Target & Schemas["UpdateTransaction"]) =>
      dataOrThrow(await api.PATCH("/api/transactions/{id}", { params: { path: { id }, query: { scope } }, body })),
    onSuccess: () => void refreshLedger(queryClient),
  });
};

/** `hidden`: the ids `hideTransactions` returned, shown again once the server answered. */
type Deletion = Target & { hidden: string[] };

/** `onError` lives on the hook, not on `mutate`: the delete fires after the sheet that asked for it is gone. */
export const useDeleteTransaction = (onError: (error: Error) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope }: Deletion) =>
      okOrThrow(await api.DELETE("/api/transactions/{id}", { params: { path: { id }, query: { scope } } })),
    onError,
    onSettled: async (_result, _error, { hidden }) => {
      await refreshLedger(queryClient);
      setPending(hidden, false);
    },
  });
};

/**
 * Hides the matching rows of every cached list while a delete waits on its undo toast, a refetch included.
 * ponytail: only months already cached; a month first opened during the 5 s still lists the series' rows there.
 */
export const hideTransactions = (
  queryClient: QueryClient,
  matches: (transaction: Schemas["Transaction"]) => boolean,
) => {
  const rows = queryClient
    .getQueriesData<Schemas["Transaction"][]>({ queryKey: ["transactions"] })
    .flatMap(([, cached]) => cached ?? []);
  const hidden = [...new Set(rows.filter(matches).map((row) => row.id))];
  setPending(hidden, true);
  return hidden;
};

export const unhideTransactions = (ids: string[]) => setPending(ids, false);

/** `period` is soldi-api's: `YYYY-MM`, `YYYY` or `all`; its own key, since `["transactions"]` holds row lists only. */
export const useTransactionCount = (period: string) =>
  useQuery({
    queryKey: ["transaction-count", period],
    queryFn: async () => dataOrThrow(await api.GET("/api/transactions/count", { params: { query: { period } } })),
    select: (answer) => answer.count,
  });

export const useEraseTransactions = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (period: string) =>
      dataOrThrow(await api.DELETE("/api/transactions", { params: { query: { period } } })),
    onSuccess: () => void refreshLedger(queryClient),
  });
};
