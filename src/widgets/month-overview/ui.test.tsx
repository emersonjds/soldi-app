import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { ScrollView } from "react-native";

import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { forecastMockFixture } from "@/entities/forecast/fixtures";
import { monthViewFixture } from "@/entities/month/fixtures";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { categoryReportMockFixture } from "@/entities/report/fixtures";
import { transactionsMockFixture } from "@/entities/transaction/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { measureSelectTrigger, SelectHost } from "@/shared/testing/select";

import { MonthOverview } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(async () => undefined) }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const settings: Schemas["Settings"] = {
  opening_balance: "0.00",
  opening_date: "2026-01-01",
  tier_red: "-400.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
  currency: "BRL",
  savings_target_pct: null,
  daily_estimate: null,
  daily_estimate_on: false,
};

const userNamed = (name: string): Schemas["User"] => ({
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name,
  email_verified: true,
  onboarded: true,
  tour_seen: true,
  admin: false,
  features: [],
});

const repliesByPath: Record<string, unknown> = {
  "/api/months/{month}": monthViewFixture,
  "/api/transactions": transactionsMockFixture,
  "/api/forecast": forecastMockFixture,
  "/api/reports/categories": categoryReportMockFixture,
  "/api/cofrinhos": cofrinhosMockFixture,
  "/api/settings": settings,
};

const mockApi = (me: Schemas["User"] = userNamed("Ana Souza")) =>
  jest.spyOn(api, "GET").mockImplementation((path) =>
    Promise.resolve({
      data: path === "/api/auth/me" ? me : repliesByPath[path],
      error: undefined,
      response: new Response(),
    }),
  );

const renderOverview = async () => {
  await render(
    <SelectHost>
      <MonthOverview />
    </SelectHost>,
    { wrapper: createWrapper() },
  );
  return userEvent.setup();
};

describe("MonthOverview", () => {
  beforeEach(() => {
    useSelectedMonth.setState({ month: "2026-11" });
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
  });
  afterEach(() => jest.restoreAllMocks());

  it("greets by first name and shows every card of the month", async () => {
    mockApi();
    await renderOverview();

    expect(await screen.findByRole("header", { name: "Olá, Ana" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "novembro de 2026" })).toBeOnTheScreen();
    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    for (const title of [
      "Contas do mês",
      "Termômetro do mês",
      "Lançamentos",
      "Próximos meses",
      "Para onde vai",
      "Economia",
    ]) {
      expect(await screen.findByText(title)).toBeOnTheScreen();
    }
  });

  it("greets with Olá alone when the name is empty", async () => {
    mockApi(userNamed(""));
    await renderOverview();

    expect(await screen.findByRole("header", { name: "Olá" })).toBeOnTheScreen();
  });

  it("switches to the month picked in Próximos meses and scrolls to the top", async () => {
    mockApi();
    const user = await renderOverview();

    await user.press(await screen.findByRole("button", { name: /mar 2027/ }));

    expect(useSelectedMonth.getState().month).toBe("2027-03");
    expect(await screen.findByRole("button", { name: "março de 2027" })).toBeOnTheScreen();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(ScrollView.prototype.scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });

  it("moves the shared month to the year picked beside the month name", async () => {
    measureSelectTrigger();
    mockApi();
    const user = await renderOverview();

    await user.press(await screen.findByRole("combobox", { name: "Ano, 2026" }));
    await user.press(screen.getByRole("option", { name: "2027" }));

    expect(useSelectedMonth.getState().month).toBe("2027-01");
    expect(await screen.findByRole("combobox", { name: "Ano, 2027" })).toBeOnTheScreen();
  });

  it("refetches the month on pull-to-refresh and keeps the content", async () => {
    const get = mockApi();
    await renderOverview();
    await screen.findByText("Saldo hoje");
    get.mockClear();

    await act(() => screen.getByTestId("month-scroll").props.refreshControl.props.onRefresh());

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-11" } } }),
    );
    expect(screen.getByText("Saldo hoje")).toBeOnTheScreen();
  });
});
