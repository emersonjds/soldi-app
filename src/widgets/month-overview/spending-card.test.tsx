import { render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";

import { categoryReportMockFixture } from "@/entities/report/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SpendingCard } from "./spending-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

const mockApi = (report: Schemas["CategoryReport"] | Error = categoryReportMockFixture) =>
  jest.spyOn(api, "GET").mockImplementation(() => (report instanceof Error ? Promise.reject(report) : ok(report)));

const withSpending = (spending: Schemas["CategoryShare"][]) => ({ ...categoryReportMockFixture, spending });

const renderCard = async () => {
  const view = await render(<SpendingCard month="2026-11" />, { wrapper: createWrapper() });
  return { view, user: userEvent.setup() };
};

describe("SpendingCard", () => {
  afterEach(() => jest.restoreAllMocks());

  it("lists the top 4 categories by amount with the server's percentage", async () => {
    mockApi(withSpending([...categoryReportMockFixture.spending].reverse()));
    await renderCard();

    expect(await screen.findByText("Para onde vai")).toBeOnTheScreen();
    const rows = screen.getAllByTestId("spending-row");
    const names = ["Aluguel & Condomínio", "Mercado", "Transporte", "Energia"];
    expect(rows).toHaveLength(4);
    rows.forEach((row, index) => {
      expect(within(row).getByText(names[index])).toBeOnTheScreen();
    });
    expect(within(rows[0]).getByText(/R\$\s2\.259,56/)).toBeOnTheScreen();
    expect(within(rows[0]).getByText("53%")).toBeOnTheScreen();
    expect(screen.queryByText("Lazer")).not.toBeOnTheScreen();
  });

  it("shows one row per category when there are fewer than 4", async () => {
    mockApi(withSpending(categoryReportMockFixture.spending.slice(0, 2)));
    await renderCard();

    await screen.findByText("Para onde vai");
    expect(screen.getAllByTestId("spending-row")).toHaveLength(2);
  });

  it("renders nothing when the month has no spending", async () => {
    const spy = mockApi(withSpending([]));
    await renderCard();

    await waitFor(() => expect(spy).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId("skeleton", { includeHiddenElements: true })).toBeNull());
    expect(screen.queryByText("Para onde vai")).not.toBeOnTheScreen();
  });

  it("opens Para onde vai on Ver tudo", async () => {
    mockApi();
    const { user } = await renderCard();

    await user.press(await screen.findByRole("link", { name: "Ver tudo ›" }));
    expect(router.push).toHaveBeenCalledWith("/(tabs)/spending");
  });

  it("retries the report inline when it fails", async () => {
    const spy = mockApi(offline);
    const { user } = await renderCard();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    const calls = spy.mock.calls.length;
    await user.press(screen.getByRole("link", { name: "Tentar de novo" }));
    await waitFor(() => expect(spy.mock.calls.length).toBe(calls + 1));
  });

  it("shows a card-height skeleton while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderCard();
    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(1);
  });
});
