import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import { monthViewFixture } from "@/entities/month/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { HeroCard } from "./hero-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/shared/lib/date", () => ({ ...jest.requireActual("@/shared/lib/date"), todayISO: () => "2026-11-10" }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockMonth = (reply: Schemas["MonthView"] | Error) =>
  jest.spyOn(api, "GET").mockImplementation(() => (reply instanceof Error ? Promise.reject(reply) : ok(reply)));

const withoutRedDays = (view: Schemas["MonthView"]): Schemas["MonthView"] => ({
  ...view,
  days: view.days.map((day) => ({ ...day, projected_tier: "light_green" })),
});

const renderCard = async (month = "2026-11") => {
  await render(<HeroCard month={month} />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("HeroCard", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows the November balance, the strip figures and every tier word", async () => {
    mockMonth(monthViewFixture);
    await renderCard();

    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.getByLabelText("1.842 reais e 10 centavos")).toBeOnTheScreen();
    expect(screen.getByText("Confortável")).toBeOnTheScreen();
    expect(screen.getByText("Entradas")).toBeOnTheScreen();
    expect(screen.getByText("+R$ 6.361,60")).toBeOnTheScreen();
    expect(screen.getByText("Saídas")).toBeOnTheScreen();
    expect(screen.getAllByText("R$ 4.256,50")).toHaveLength(2);
    expect(screen.getByText("Projetado")).toBeOnTheScreen();
    expect(screen.getByText("-R$ 312,40")).toBeOnTheScreen();
    expect(screen.getByText("Atenção")).toBeOnTheScreen();
    expect(screen.getByText("no fim do mês")).toBeOnTheScreen();
    expect(screen.getByText("Para onde foi a entrada")).toBeOnTheScreen();
    expect(screen.getByTestId("legend-Gastos")).toHaveTextContent(/R\$ 4\.256,50/);
    expect(screen.getByTestId("legend-Livre")).toHaveTextContent(/R\$ 1\.328,97/);
  });

  it("warns about the first red day and opens Lançamentos on it", async () => {
    mockMonth(monthViewFixture);
    const user = await renderCard();

    expect(await screen.findByText("Dia 23 fica no vermelho: -R$ 675,00")).toBeOnTheScreen();
    expect(screen.getByTestId("alert-icon", { includeHiddenElements: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Ver o dia" }));

    expect(router.push).toHaveBeenCalledWith({ pathname: "/transactions", params: { day: "2026-11-23" } });
  });

  it("shows no banner when no day ahead is red", async () => {
    mockMonth(withoutRedDays(monthViewFixture));
    await renderCard();

    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.queryByTestId("alert-banner")).not.toBeOnTheScreen();
  });

  it("says Fechou o mês com on a past month, with no banner", async () => {
    const days = monthViewFixture.days.map((day) => ({ ...day, is_today: false, is_future: false }));
    mockMonth({ ...monthViewFixture, month: "2026-10", days });
    await renderCard("2026-10");

    expect(await screen.findByText("Fechou o mês com")).toBeOnTheScreen();
    expect(screen.queryByText("Saldo hoje")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("alert-banner")).not.toBeOnTheScreen();
  });

  it("keeps Saldo hoje on a future month", async () => {
    mockMonth({ ...monthViewFixture, month: "2026-12", projected_balance: "2500.00", projected_tier: "green" });
    await renderCard("2026-12");

    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.getByText("Folga")).toBeOnTheScreen();
  });

  it("hides the split bar without an entrada", async () => {
    mockMonth({ ...monthViewFixture, totals: { ...monthViewFixture.totals, income: "0.00" } });
    await renderCard();

    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.queryByText("Para onde foi a entrada")).not.toBeOnTheScreen();
  });

  it("shows card-height skeletons while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderCard();

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(2);
  });

  it("offers an inline retry that refetches the month", async () => {
    const get = mockMonth(new TypeError("Network request failed"));
    const user = await renderCard();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    get.mockRestore();
    mockMonth(monthViewFixture);
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
  });
});
