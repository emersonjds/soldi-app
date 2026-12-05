import { act, renderHook, waitFor } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { cofrinhosMockFixture } from "./fixtures";
import { useCofrinhos, useCreateCofrinho, useSaveToCofrinho, useWithdrawFromCofrinho } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const created = (data: unknown) => ({ data, error: undefined, response: new Response(null, { status: 201 }) });
const refused = {
  data: undefined,
  error: { status: 422, title: "Rule", type: "urn:soldi:error:insufficient-cofrinho" },
  response: new Response(null, { status: 422 }),
};

const [reserva] = cofrinhosMockFixture.items;

const seeded = () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["cofrinhos", "2026-11"], cofrinhosMockFixture);
  return queryClient;
};
const cached = (queryClient: ReturnType<typeof createTestQueryClient>) =>
  queryClient.getQueryData<typeof cofrinhosMockFixture>(["cofrinhos", "2026-11"]);

describe("useCofrinhos", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for the cofrinhos of the month and keys them by month", async () => {
    const getSpy = jest.spyOn(api, "GET").mockResolvedValue({
      data: cofrinhosMockFixture,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useCofrinhos("2026-11"), { wrapper: createWrapper(queryClient) });

    await waitFor(() => expect(result.current.data).toEqual(cofrinhosMockFixture));
    expect(getSpy).toHaveBeenCalledWith("/api/cofrinhos", { params: { query: { month: "2026-11" } } });
    expect(queryClient.getQueryData(["cofrinhos", "2026-11"])).toEqual(cofrinhosMockFixture);
  });
});

describe("useSaveToCofrinho", () => {
  afterEach(() => jest.restoreAllMocks());

  it("saves today as a Saída on the cofrinho and shows it on the card and the total at once", async () => {
    let answer: (value: unknown) => void = () => undefined;
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const queryClient = seeded();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useSaveToCofrinho(), { wrapper: createWrapper(queryClient) });

    await act(async () => result.current.mutate({ categoryId: reserva.category_id, amount: "50.10" }));

    await waitFor(() => expect(cached(queryClient)?.total_saved).toBe("5500.10"));
    expect(cached(queryClient)?.items[0].balance).toBe("3250.10");
    expect(cached(queryClient)?.items[1].balance).toBe("1450.00");
    expect(post).toHaveBeenCalledWith("/api/transactions", {
      body: { date: "2026-11-10", amount: "50.10", kind: "bill", category_id: reserva.category_id },
    });
    await act(async () => answer(created({ id: "tx-1" })));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    for (const key of ["cofrinhos", "month", "transactions", "transaction-count", "forecast", "report"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });

  it("rolls the card and the total back when the save fails", async () => {
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const queryClient = seeded();
    jest.spyOn(queryClient, "invalidateQueries").mockResolvedValue();
    const { result } = await renderHook(() => useSaveToCofrinho(), { wrapper: createWrapper(queryClient) });

    await act(async () => result.current.mutate({ categoryId: reserva.category_id, amount: "50.00" }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(cached(queryClient)).toEqual(cofrinhosMockFixture);
  });
});

describe("useWithdrawFromCofrinho", () => {
  afterEach(() => jest.restoreAllMocks());

  it("takes the amount out of the card and the total, and asks the API to withdraw it today", async () => {
    let answer: (value: unknown) => void = () => undefined;
    const post = jest.spyOn(api, "POST").mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const queryClient = seeded();
    jest.spyOn(queryClient, "invalidateQueries").mockResolvedValue();
    const { result } = await renderHook(() => useWithdrawFromCofrinho(), { wrapper: createWrapper(queryClient) });

    await act(async () => result.current.mutate({ categoryId: reserva.category_id, amount: "200.00" }));

    await waitFor(() => expect(cached(queryClient)?.items[0].balance).toBe("3000.00"));
    expect(cached(queryClient)?.total_saved).toBe("5250.00");
    expect(post).toHaveBeenCalledWith("/api/cofrinhos/{category_id}/withdraw", {
      params: { path: { category_id: reserva.category_id } },
      body: { date: "2026-11-10", amount: "200.00" },
    });
    await act(async () => answer(refused));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(cached(queryClient)).toEqual(cofrinhosMockFixture);
  });
});

describe("useCreateCofrinho", () => {
  afterEach(() => jest.restoreAllMocks());

  it("creates a Saída subcategory of Economia and refreshes the cofrinhos and categories", async () => {
    const post = jest.spyOn(api, "POST").mockResolvedValue(created({ id: "cof-new" }));
    const queryClient = createTestQueryClient();
    const invalidate = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = await renderHook(() => useCreateCofrinho(), { wrapper: createWrapper(queryClient) });

    await act(async () =>
      result.current.mutate({ name: "Viagem", parentId: "economia", target: "4000.00", deadline: "2027-07-31" }),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(post).toHaveBeenCalledWith("/api/categories", {
      body: { name: "Viagem", kind: "bill", parent_id: "economia", target: "4000.00", deadline: "2027-07-31" },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["cofrinhos"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["categories"] });
  });
});
