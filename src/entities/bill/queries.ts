import { queryOptions } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

export const billsQuery = queryOptions({
  queryKey: ["bills"],
  queryFn: async () => dataOrThrow(await api.GET("/api/bills", { params: { query: { include_inactive: true } } })),
});
