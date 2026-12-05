import { renderHook, waitFor } from "@testing-library/react-native";

import { api } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import { categoryReportMockFixture } from "./fixtures";
import { useCategoryReport } from "./model";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe("useCategoryReport", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for the month's category report and keys it by month", async () => {
    const getSpy = jest.spyOn(api, "GET").mockResolvedValue({
      data: categoryReportMockFixture,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    const queryClient = createTestQueryClient();

    const { result } = await renderHook(() => useCategoryReport("2026-11"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.data).toEqual(categoryReportMockFixture));
    expect(getSpy).toHaveBeenCalledWith("/api/reports/categories", { params: { query: { month: "2026-11" } } });
    expect(queryClient.getQueryData(["report", "categories", "2026-11"])).toEqual(categoryReportMockFixture);
  });
});
