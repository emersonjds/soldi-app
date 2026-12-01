import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";

export const useMonth = (month = todayISO().slice(0, 7)) =>
  useQuery({
    queryKey: ["month", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/months/{month}", { params: { path: { month } } })),
  });
