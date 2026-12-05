import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { setPending } from "@/shared/ui/undo-toast";

import { useArchiveCategory, useCategories, useCreateCategory, useUpdateCategory } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const market: Schemas["Category"] = {
  id: "id-market",
  name: "Mercado",
  kind: "daily",
  icon: "shopping-cart",
  color: "cat-3",
  is_savings: false,
  is_card_group: false,
};
const rent: Schemas["Category"] = { ...market, id: "id-rent", name: "Aluguel", kind: "bill" };

const reply = <Data>(data: Data, status = 200) =>
  Promise.resolve({ data, error: undefined, response: new Response(null, { status }) });

afterEach(() => {
  jest.restoreAllMocks();
  setPending(["id-market"], false);
});

describe("useCategories", () => {
  it("leaves out a category waiting on its undo toast", async () => {
    jest.spyOn(api, "GET").mockImplementation(() => reply([market, rent]));
    setPending(["id-market"], true);

    const { result } = await renderHook(() => useCategories(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual([rent]));
  });
});

describe("category writes", () => {
  it("creates, renames and archives, refreshing every screen that shows a category", async () => {
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const post = jest.spyOn(api, "POST").mockImplementation(() => reply(market, 201));
    const patch = jest.spyOn(api, "PATCH").mockReturnValue(reply(market));
    const remove = jest.spyOn(api, "DELETE").mockImplementation(() => reply(undefined, 204));
    const wrapper = createWrapper(queryClient);
    const { result } = await renderHook(
      () => ({
        create: useCreateCategory(),
        update: useUpdateCategory(),
        archive: useArchiveCategory(jest.fn()),
      }),
      { wrapper },
    );

    await act(() => result.current.create.mutateAsync({ name: "Mercado", kind: "daily" }));
    await act(() => result.current.update.mutateAsync({ id: "id-market", name: "Feira" }));
    await act(() => result.current.archive.mutateAsync({ id: "id-market", hidden: ["id-market"] }));

    expect(post).toHaveBeenCalledWith("/api/categories", { body: { name: "Mercado", kind: "daily" } });
    expect(patch).toHaveBeenCalledWith("/api/categories/{id}", {
      params: { path: { id: "id-market" } },
      body: { name: "Feira" },
    });
    expect(remove).toHaveBeenCalledWith("/api/categories/{id}", { params: { path: { id: "id-market" } } });
    for (const key of ["categories", "month", "transactions", "report", "bills", "cofrinhos"]) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
    }
  });

  it("reports a refused archive and shows the row again", async () => {
    const onError = jest.fn();
    jest.spyOn(api, "DELETE").mockRejectedValue(new Error("cofrinho-not-empty"));
    setPending(["id-market"], true);
    const { result } = await renderHook(() => useArchiveCategory(onError), { wrapper: createWrapper() });

    await act(async () => result.current.mutate({ id: "id-market", hidden: ["id-market"] }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.any(Error), "id-market"));
    jest.spyOn(api, "GET").mockImplementation(() => reply([market]));
    const { result: list } = await renderHook(() => useCategories(), { wrapper: createWrapper() });
    await waitFor(() => expect(list.current.data).toEqual([market]));
  });
});
