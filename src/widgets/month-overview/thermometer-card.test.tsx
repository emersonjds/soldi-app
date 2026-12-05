import { render, screen, userEvent, waitFor } from "@testing-library/react-native";

import { monthViewFixture } from "@/entities/month/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { ThermometerCard } from "./thermometer-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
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

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

type Replies = { month?: Schemas["MonthView"] | Error; settingsReply?: Schemas["Settings"] | Error };

const mockApi = ({ month = monthViewFixture, settingsReply = settings }: Replies = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    const reply = path === "/api/settings" ? settingsReply : month;
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderCard = async (month = "2026-11") => {
  await render(<ThermometerCard month={month} />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("ThermometerCard", () => {
  afterEach(() => jest.restoreAllMocks());

  it("marks today's tier on the strip and teaches the next threshold", async () => {
    mockApi();
    await renderCard();

    expect(await screen.findByText("Termômetro do mês")).toBeOnTheScreen();
    expect(screen.getByLabelText("Termômetro: faixa Confortável")).toBeOnTheScreen();
    expect(screen.getByText("Hoje você está em Confortável. Abaixo de R$ 1.000,00 vira Apertado.")).toBeOnTheScreen();
  });

  it("shows a card-height skeleton while loading", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await renderCard();

    expect(screen.getByTestId("skeleton", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("stops after the first sentence on the red tier", async () => {
    mockApi({ month: { ...monthViewFixture, balance_today_tier: "red" } });
    await renderCard();

    expect(await screen.findByText("Hoje você está em Crítico.")).toBeOnTheScreen();
  });

  it("retries only the settings inline when they fail", async () => {
    const get = mockApi({ settingsReply: offline });
    const user = await renderCard();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(screen.getByText("Termômetro do mês")).toBeOnTheScreen();
    get.mockRestore();
    const retried = mockApi();
    await user.press(screen.getByText("Tentar de novo"));

    expect(await screen.findByLabelText("Termômetro: faixa Confortável")).toBeOnTheScreen();
    expect(retried).toHaveBeenCalledWith("/api/settings");
    expect(retried).not.toHaveBeenCalledWith("/api/months/{month}", expect.anything());
  });

  it("is not rendered on a past month", async () => {
    const get = mockApi({ month: { ...monthViewFixture, month: "2026-10" } });
    await renderCard("2026-10");

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Termômetro do mês")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("skeleton", { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  it("leaves a failing month to the hero's retry", async () => {
    mockApi({ month: offline });
    await renderCard();

    await waitFor(() =>
      expect(screen.queryByTestId("skeleton", { includeHiddenElements: true })).not.toBeOnTheScreen(),
    );
    expect(screen.queryByText("Termômetro do mês")).not.toBeOnTheScreen();
    expect(screen.queryByText("Não deu para carregar esta parte.")).not.toBeOnTheScreen();
  });
});
