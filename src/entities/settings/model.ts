import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

export const useSettings = () =>
  useQuery({
    queryKey: ["settings"],
    queryFn: async () => dataOrThrow(await api.GET("/api/settings")),
    staleTime: 5 * 60_000,
  });
