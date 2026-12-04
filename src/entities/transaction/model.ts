import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["CreateTransaction"]) =>
      dataOrThrow(await api.POST("/api/transactions", { body })),
    onSuccess: () => {
      // The month view's balance and day list depend on every transaction; invalidate the whole family.
      void queryClient.invalidateQueries({ queryKey: ["month"] });
    },
  });
};
