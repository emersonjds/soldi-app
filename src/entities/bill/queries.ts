import { queryOptions } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

/** Under `["month", month]`, so every bill and entry mutation refreshes it (web SOL-119). */
export const faturaQuery = (month: string, cardId: string) =>
  queryOptions({
    queryKey: ["month", month, "fatura", cardId],
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/api/months/{month}/faturas/{card_id}", { params: { path: { month, card_id: cardId } } }),
      ),
  });

export const billsQuery = queryOptions({
  queryKey: ["bills"],
  queryFn: async () => dataOrThrow(await api.GET("/api/bills", { params: { query: { include_inactive: true } } })),
});
