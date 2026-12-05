import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

/** `month` is `YYYY-MM`. */
export const useCategoryReport = (month: string) =>
  useQuery({
    queryKey: ["report", "categories", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/reports/categories", { params: { query: { month } } })),
  });
