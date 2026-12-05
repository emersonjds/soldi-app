import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";

export const useSettings = () =>
  useQuery({
    queryKey: ["settings"],
    queryFn: async () => dataOrThrow(await api.GET("/api/settings")),
    staleTime: 5 * 60_000,
  });

/** Bounds recolor every day and the opening balance moves every balance, so months and the forecast refetch. */
export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["UpdateSettings"]) => dataOrThrow(await api.PATCH("/api/settings", { body })),
    onSuccess: (saved) => {
      queryClient.setQueryData(["settings"], saved);
      for (const key of ["month", "forecast"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
};
