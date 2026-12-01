import { useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

export const useCategories = () =>
  useQuery({
    queryKey: ["categories"],
    queryFn: async () => dataOrThrow(await api.GET("/api/categories")),
    staleTime: 5 * 60_000,
  });
