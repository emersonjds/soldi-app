import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";
import { cents, fromCents } from "@/shared/lib/tier";

/** `month` is `YYYY-MM` and sets `saved_this_month`; balances are always as of now. */
export const useCofrinhos = (month: string) =>
  useQuery({
    queryKey: ["cofrinhos", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/cofrinhos", { params: { query: { month } } })),
  });

/** The API names Economia's own money `Sem objetivo`; the product calls it Reserva Livre. */
export const cofrinhoName = (cofrinho: Schemas["Cofrinho"]) => (cofrinho.parent ? "Reserva Livre" : cofrinho.name);

type Move = { categoryId: string; amount: string; date: string };

/** Moves the card and the total in every cached month at once, in integer cents; hands back the undo. */
const patchBalance = async (client: QueryClient, { categoryId, amount }: Move, sign: 1 | -1) => {
  const filters = { queryKey: ["cofrinhos"] };
  const shift = (balance: string) => fromCents(cents(balance) + sign * cents(amount));
  await client.cancelQueries(filters);
  const previous = client.getQueriesData<Schemas["Cofrinhos"]>(filters);
  client.setQueriesData<Schemas["Cofrinhos"]>(
    filters,
    (view) =>
      view && {
        ...view,
        total_saved: shift(view.total_saved),
        items: view.items.map((item) =>
          item.category_id === categoryId ? { ...item, balance: shift(item.balance) } : item,
        ),
      },
  );
  return () => {
    for (const [queryKey, view] of previous) client.setQueryData(queryKey, view);
  };
};

// A guardado or a resgate is an entry: it moves the month, its ledger, the forecast and the reports too.
const refresh = (client: QueryClient) =>
  Promise.all(
    ["cofrinhos", "month", "transactions", "transaction-count", "forecast", "report"].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );

/** Guardar: a Saída on the cofrinho's category (a subcategory of Economia, kind `bill`). */
export const useSaveToCofrinho = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryId, amount, date }: Move) =>
      dataOrThrow(
        await api.POST("/api/transactions", {
          body: { date, amount, kind: "bill", category_id: categoryId },
        }),
      ),
    onMutate: (move) => patchBalance(client, move, 1),
    onError: (_error, _move, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

/** Resgatar: the API refuses (`insufficient-cofrinho`) what would leave the cofrinho below zero on any day. */
export const useWithdrawFromCofrinho = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryId, amount, date }: Move) =>
      dataOrThrow(
        await api.POST("/api/cofrinhos/{category_id}/withdraw", {
          params: { path: { category_id: categoryId } },
          body: { date, amount },
        }),
      ),
    onMutate: (move) => patchBalance(client, move, -1),
    onError: (_error, _move, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

type NewCofrinho = { name: string; parentId: string; target: string | null; deadline: string | null };

/** A cofrinho is a Saída subcategory of Economia; the API gives it Economia's color. */
export const useCreateCofrinho = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, parentId, target, deadline }: NewCofrinho) =>
      dataOrThrow(
        await api.POST("/api/categories", { body: { name, kind: "bill", parent_id: parentId, target, deadline } }),
      ),
    onSettled: () =>
      Promise.all(["cofrinhos", "categories"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
};
