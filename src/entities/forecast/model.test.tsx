import { renderHook, waitFor } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { forecastMockFixture } from "./fixtures";
import { useForecast } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe("useForecast", () => {
  afterEach(() => jest.restoreAllMocks());

  it("loads the forecast under its own key, outside the month queries", async () => {
    const getSpy = jest.spyOn(api, "GET").mockResolvedValue({
      data: forecastMockFixture,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useForecast(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => expect(result.current.data).toEqual(forecastMockFixture));
    expect(getSpy).toHaveBeenCalledWith("/api/forecast");
    expect(queryClient.getQueryData(["forecast"])).toEqual(forecastMockFixture);
    expect(queryClient.getQueryCache().findAll({ queryKey: ["month"] })).toHaveLength(0);
  });
});
