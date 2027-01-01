import { queryOptions, useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";

export const monthQuery = (month: string) =>
  queryOptions({
    queryKey: ["month", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/months/{month}", { params: { path: { month } } })),
  });

export const useMonth = (month = todayISO().slice(0, 7), enabled = true) => useQuery({ ...monthQuery(month), enabled });
