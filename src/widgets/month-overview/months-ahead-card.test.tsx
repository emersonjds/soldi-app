import { render, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { FORECAST_LATE_OPENING, forecastMockFixture } from "@/entities/forecast/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { MonthsAheadCard } from "./months-ahead-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(() => Promise.reject(new Error("haptics unavailable"))) }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

const mockApi = (forecast: Schemas["Forecast"] | Error = forecastMockFixture) =>
  jest
    .spyOn(api, "GET")
    .mockImplementation(() => (forecast instanceof Error ? Promise.reject(forecast) : ok(forecast)));

const renderCard = async (onPickMonth = jest.fn(), onCanIAfford = jest.fn()) => {
  await render(<MonthsAheadCard onPickMonth={onPickMonth} onCanIAfford={onCanIAfford} />, {
    wrapper: createWrapper(),
  });
  return userEvent.setup();
};

const tileOf = (label: string) => screen.getByRole("button", { name: new RegExp(label) });

describe("MonthsAheadCard", () => {
  afterEach(() => jest.clearAllMocks());
  afterAll(() => jest.restoreAllMocks());

  it("shows 12 tiles from the current month, each with its lowest balance and tier", async () => {
    mockApi();
    await renderCard();

    expect(await screen.findByText("Próximos meses")).toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(12);
    const november = tileOf("nov 2026");
    expect(within(november).getByText(/-R\$\s312,40/)).toBeOnTheScreen();
    expect(within(november).getByLabelText("faixa Atenção")).toBeOnTheScreen();
    expect(tileOf("out 2027")).toBeOnTheScreen();
  });

  it("marks only the first red month with the Crítico icon", async () => {
    mockApi();
    await renderCard();

    await screen.findByText("Próximos meses");
    const march = tileOf("mar 2027");
    expect(within(march).getByTestId("critical-icon", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(within(march).getByText(/-R\$\s420,00/)).toBeOnTheScreen();
    expect(screen.getAllByTestId("critical-icon", { includeHiddenElements: true })).toHaveLength(1);
  });

  it("shows only the month on a tile before the opening date", async () => {
    mockApi(FORECAST_LATE_OPENING);
    await renderCard();

    await screen.findByText("Próximos meses");
    const november = tileOf("nov 2026");
    expect(within(november).queryByText(/R\$/)).not.toBeOnTheScreen();
    expect(within(november).queryByTestId("tier-dot")).not.toBeOnTheScreen();
    expect(within(tileOf("jan 2027")).getByText(/R\$\s1\.000,00/)).toBeOnTheScreen();
  });

  it("picks the tapped month with a selection haptic", async () => {
    mockApi();
    const onPickMonth = jest.fn();
    const user = await renderCard(onPickMonth);

    await screen.findByText("Próximos meses");
    await user.press(tileOf("mar 2027"));
    expect(onPickMonth).toHaveBeenCalledWith("2027-03");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("ends with the Posso comprar isso? chip", async () => {
    mockApi();
    const onCanIAfford = jest.fn();
    const user = await renderCard(jest.fn(), onCanIAfford);

    await user.press(await screen.findByRole("link", { name: "Posso comprar isso?" }));
    expect(onCanIAfford).toHaveBeenCalledTimes(1);
  });

  it("retries the forecast inline when it fails", async () => {
    const spy = mockApi(offline);
    const user = await renderCard();

    expect(await screen.findByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    expect(screen.getByText("Próximos meses")).toBeOnTheScreen();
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
