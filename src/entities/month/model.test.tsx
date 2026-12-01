import { renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { useMonth } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const emptyMonth: Schemas["MonthView"] = {
  month: "2026-11",
  balance_today: "0.00",
  balance_today_tier: "green",
  projected_balance: "0.00",
  projected_tier: "green",
  bills_of_month: [],
  days: [],
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
};

describe("useMonth", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("loads the requested month", async () => {
    const getSpy = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: emptyMonth, error: undefined, response: new Response(null, { status: 200 }) });

    const { result } = await renderHook(() => useMonth("2026-11"), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual(emptyMonth));
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-11" } } });
  });

  it("loads the current month by default", async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    const getSpy = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: emptyMonth, error: undefined, response: new Response(null, { status: 200 }) });

    const { result } = await renderHook(() => useMonth(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-11" } } });
  });
});
