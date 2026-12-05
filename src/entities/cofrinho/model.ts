import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

/** `month` is `YYYY-MM` and sets `saved_this_month`; balances are always as of now. */
export const useCofrinhos = (month: string) =>
  useQuery({
    queryKey: ["cofrinhos", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/cofrinhos", { params: { query: { month } } })),
  });
