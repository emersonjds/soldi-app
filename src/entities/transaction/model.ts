import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";

/** `month` is `YYYY-MM`; `categoryId` narrows the list to one category. */
export const useTransactions = (month: string, categoryId?: string) =>
  useQuery({
    queryKey: ["transactions", month, categoryId ?? null],
    queryFn: async () =>
      dataOrThrow(await api.GET("/api/transactions", { params: { query: { month, category_id: categoryId } } })),
  });

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["CreateTransaction"]) =>
      dataOrThrow(await api.POST("/api/transactions", { body })),
    onSuccess: () => refreshLedger(queryClient),
  });
};

/** Balances carry into every later month and day; reports, cofrinhos and the forecast read the same rows. */
const refreshLedger = (queryClient: QueryClient) => {
  for (const key of ["month", "transactions", "report", "cofrinhos", "forecast"])
    void queryClient.invalidateQueries({ queryKey: [key] });
};

type Target = { id: string; scope: Schemas["Scope"] };

/** Every month refreshes: a new date can move the entry, or the series, into another month. */
export const useUpdateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope, ...body }: Target & Schemas["UpdateTransaction"]) =>
      dataOrThrow(await api.PATCH("/api/transactions/{id}", { params: { path: { id }, query: { scope } }, body })),
    onSuccess: () => refreshLedger(queryClient),
  });
};

export const useDeleteTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope }: Target) =>
      okOrThrow(await api.DELETE("/api/transactions/{id}", { params: { path: { id }, query: { scope } } })),
    onSettled: () => refreshLedger(queryClient),
  });
};

/** Optimistic removal from every cached list while a delete waits on its undo toast. */
export const hideTransactions = (queryClient: QueryClient, matches: (transaction: Schemas["Transaction"]) => boolean) =>
  queryClient.setQueriesData<Schemas["Transaction"][]>({ queryKey: ["transactions"] }, (rows) =>
    rows?.filter((row) => !matches(row)),
  );
