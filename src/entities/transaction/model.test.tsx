import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { transactionsMockFixture } from "./fixtures";
import { useCreateTransaction, useTransactions } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const ok = <Data,>(data: Data) => ({ data, error: undefined, response: new Response(null, { status: 200 }) });

describe("useTransactions", () => {
  afterEach(() => jest.restoreAllMocks());

  it("loads the month's rows under a key with no category", async () => {
    const getSpy = jest.spyOn(api, "GET").mockResolvedValue(ok(transactionsMockFixture));
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useTransactions("2026-11"), { wrapper: createWrapper(queryClient) });

    await waitFor(() => expect(result.current.data).toEqual(transactionsMockFixture));
    expect(getSpy).toHaveBeenCalledWith("/api/transactions", {
      params: { query: { month: "2026-11", category_id: undefined } },
    });
    expect(queryClient.getQueryData(["transactions", "2026-11", null])).toEqual(transactionsMockFixture);
  });

  it("narrows the rows to one category under a key carrying it", async () => {
    const marketRows = transactionsMockFixture.filter((transaction) => transaction.category.id === "cat-Mercado");
    const getSpy = jest.spyOn(api, "GET").mockResolvedValue(ok(marketRows));
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useTransactions("2026-11", "cat-Mercado"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.data).toEqual(marketRows));
    expect(getSpy).toHaveBeenCalledWith("/api/transactions", {
      params: { query: { month: "2026-11", category_id: "cat-Mercado" } },
    });
    expect(queryClient.getQueryData(["transactions", "2026-11", "cat-Mercado"])).toEqual(marketRows);
  });
});

describe("useCreateTransaction", () => {
  afterEach(() => jest.restoreAllMocks());

  it("posts the entry and refreshes every query that reads transactions, the forecast included", async () => {
    const created = transactionsMockFixture[2];
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: created, error: undefined, response: new Response(null, { status: 201 }) });
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const body: Schemas["CreateTransaction"] = {
      date: "2026-11-10",
      amount: "184.31",
      kind: "daily",
      category_id: "cat-Mercado",
    };

    const { result } = await renderHook(() => useCreateTransaction(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync(body));

    expect(postSpy).toHaveBeenCalledWith("/api/transactions", { body });
    for (const key of ["month", "transactions", "report", "cofrinhos", "forecast"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });
});
