import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { setPending, useToastStore } from "@/shared/ui/undo-toast";

/** Rows pending an archive stay out. */
export const useCategories = () => {
  const pendingIds = useToastStore((state) => state.pendingIds);
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => dataOrThrow(await api.GET("/api/categories")),
    staleTime: 5 * 60_000,
    select: (categories) => categories.filter((category) => !pendingIds.has(category.id)),
  });
};

// Every screen that shows a category's name, icon or color reads one of these.
const refresh = (client: QueryClient) =>
  Promise.all(
    ["categories", "month", "transactions", "report", "bills", "cofrinhos", "forecast"].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );

export const useCreateCategory = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["CreateCategory"]) => dataOrThrow(await api.POST("/api/categories", { body })),
    onSuccess: () => void refresh(client),
  });
};

export const useUpdateCategory = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Schemas["UpdateCategory"] & { id: string }) =>
      dataOrThrow(await api.PATCH("/api/categories/{id}", { params: { path: { id } }, body })),
    onSuccess: () => void refresh(client),
  });
};

/** `hidden`: the category and its subcategories, shown again once the server answered. */
type Archive = { id: string; hidden: string[] };

/** Archives (D57); `onError` lives on the hook, the request fires after the undo toast, not from a screen's tap. */
export const useArchiveCategory = (onError: (error: Error, id: string) => void) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: Archive) =>
      okOrThrow(await api.DELETE("/api/categories/{id}", { params: { path: { id } } })),
    onError: (error, { id }) => onError(error, id),
    onSettled: async (_result, _error, { hidden }) => {
      await refresh(client);
      setPending(hidden, false);
    },
  });
};
