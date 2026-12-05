import { act, renderHook, waitFor } from "@testing-library/react-native";

import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { transactionsMockFixture } from "./fixtures";
import {
  hideTransactions,
  unhideTransactions,
  useCreateTransaction,
  useDeleteTransaction,
  useEraseTransactions,
  useTransactionCount,
  useTransactions,
  useUpdateTransaction,
} from "./model";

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

const LEDGER_KEYS = ["month", "transactions", "report", "cofrinhos", "forecast"];

describe("useUpdateTransaction", () => {
  afterEach(() => jest.restoreAllMocks());

  it("patches the entry with its scope and refreshes every month, the old one and the new one alike", async () => {
    const saved = transactionsMockFixture[2];
    const patchSpy = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: saved, error: undefined, response: new Response(null, { status: 200 }) });
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateTransaction(), { wrapper: createWrapper(queryClient) });
    await act(() => result.current.mutateAsync({ id: "tx-12", scope: "following", amount: "190.00" }));

    expect(patchSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-12" }, query: { scope: "following" } },
      body: { amount: "190.00" },
    });
    for (const key of LEDGER_KEYS) expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });
});

describe("useDeleteTransaction", () => {
  afterEach(() => jest.restoreAllMocks());

  it("deletes the entry with its scope, refreshes the ledger and reports a refusal even when nobody listens", async () => {
    const deleteSpy = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: { detail: "gone" }, response: new Response(null, { status: 404 }) });
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const onError = jest.fn();
    useToastStore.setState({ pendingIds: new Set(["tx-08", "tx-other"]) });

    const { result, unmount } = await renderHook(() => useDeleteTransaction(onError), {
      wrapper: createWrapper(queryClient),
    });
    const { mutate } = result.current;
    await unmount();
    await act(async () => mutate({ id: "tx-08", scope: "all", hidden: ["tx-08"] }));

    expect(deleteSpy).toHaveBeenCalledWith("/api/transactions/{id}", {
      params: { path: { id: "tx-08" }, query: { scope: "all" } },
    });
    await waitFor(() => expect(onError.mock.calls[0]?.[0]).toBeInstanceOf(ApiError));
    for (const key of LEDGER_KEYS) expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
    await waitFor(() => expect([...useToastStore.getState().pendingIds]).toEqual(["tx-other"]));
  });
});

describe("hideTransactions", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useToastStore.setState({ pendingIds: new Set() });
  });

  it("keeps the matching rows of every cached list out of the lists, a refetch included, until shown again", async () => {
    jest.spyOn(api, "GET").mockResolvedValue(ok(transactionsMockFixture));
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["transactions", "2026-12", "cat-Lazer"], [transactionsMockFixture[6]]);
    const { result } = await renderHook(() => useTransactions("2026-11"), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(result.current.data).toHaveLength(transactionsMockFixture.length));

    let hidden: string[] = [];
    await act(async () => {
      hidden = hideTransactions(queryClient, (transaction) => transaction.series?.id === "series-netflix");
    });
    await act(() => result.current.refetch());

    expect(hidden).toEqual([transactionsMockFixture[6].id]);
    expect(result.current.data).toHaveLength(transactionsMockFixture.length - 1);
    expect(result.current.data?.some((transaction) => transaction.series?.id === "series-netflix")).toBe(false);

    await act(async () => unhideTransactions(hidden));
    expect(result.current.data).toHaveLength(transactionsMockFixture.length);
  });
});

describe("useTransactionCount", () => {
  afterEach(() => jest.restoreAllMocks());

  it("counts the entries of a period", async () => {
    const get = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: { count: 42 }, error: undefined, response: new Response() });

    const { result } = await renderHook(() => useTransactionCount("2026-11"), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toBe(42));
    expect(get).toHaveBeenCalledWith("/api/transactions/count", { params: { query: { period: "2026-11" } } });
  });
});

describe("useEraseTransactions", () => {
  afterEach(() => jest.restoreAllMocks());

  it("deletes a period and refetches the ledger", async () => {
    const remove = jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: { deleted: 42 }, error: undefined, response: new Response() });
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useEraseTransactions(), { wrapper: createWrapper(queryClient) });

    await act(() => result.current.mutateAsync("2026"));

    expect(remove).toHaveBeenCalledWith("/api/transactions", { params: { query: { period: "2026" } } });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["transactions"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["month"] });
  });
});
