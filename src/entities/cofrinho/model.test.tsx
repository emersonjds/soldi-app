import { renderHook, waitFor } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { cofrinhosMockFixture } from "./fixtures";
import { useCofrinhos } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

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
