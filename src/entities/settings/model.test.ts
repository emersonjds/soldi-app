import { renderHook, waitFor } from "@testing-library/react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { useSettings } from "./model";

const settings: Schemas["Settings"] = {
  currency: "BRL",
  daily_estimate: null,
  daily_estimate_on: false,
  opening_balance: "1000.00",
  opening_date: "2026-11-01",
  savings_target_pct: null,
  tier_red: "-500.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
};

describe("useSettings", () => {
  afterEach(() => jest.restoreAllMocks());

  it("loads the tier bounds from the settings endpoint", async () => {
    const get = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: settings, error: undefined, response: new Response() });

    const { result } = await renderHook(() => useSettings(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual(settings));
    expect(get).toHaveBeenCalledWith("/api/settings");
  });
});
