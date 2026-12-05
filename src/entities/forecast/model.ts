import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

/** Not under `["month"]`: the bill `patchRow` rewrites every `["month"]` query as a `MonthView`. */
export const useForecast = () =>
  useQuery({
    queryKey: ["forecast"],
    queryFn: async () => dataOrThrow(await api.GET("/api/forecast")),
    staleTime: 5 * 60_000,
  });
