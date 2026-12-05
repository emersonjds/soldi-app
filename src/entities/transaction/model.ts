import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";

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
    onSuccess: () => {
      // Balances carry into every later month and day; reports, cofrinhos and the forecast read the same rows.
      for (const key of ["month", "transactions", "report", "cofrinhos", "forecast"])
        void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
};
