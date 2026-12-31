import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SavingsCard } from "./savings-card";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });
const offline = new TypeError("Network request failed");

const mockApi = (cofrinhos: Schemas["Cofrinhos"] | Error = cofrinhosMockFixture) =>
  jest
    .spyOn(api, "GET")
    .mockImplementation(() => (cofrinhos instanceof Error ? Promise.reject(cofrinhos) : ok(cofrinhos)));

const renderCard = async () => {
  await render(<SavingsCard month="2026-11" />, { wrapper: createWrapper() });
  return userEvent.setup();
};

describe("SavingsCard", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows Guardado and the first 2 cofrinhos in API order", async () => {
    mockApi();
    await renderCard();

    expect(await screen.findByText("Economia")).toBeOnTheScreen();
    expect(screen.getByText("Guardado")).toBeOnTheScreen();
    expect(screen.getByText(/R\$\s5\.450,00/)).toBeOnTheScreen();
    expect(screen.getByText("Reserva de emergência")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s3\.200,00 de R\$\s10\.000,00 · 32%$/)).toBeOnTheScreen();
    expect(screen.getByText("Viagem")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s1\.450,00 de R\$\s5\.000,00 · 29%$/)).toBeOnTheScreen();
    expect(screen.queryByText("Notebook")).not.toBeOnTheScreen();
    const [emergencyProgress, tripProgress] = screen.getAllByRole("progressbar");
    expect(emergencyProgress).toHaveAccessibilityValue({ now: 32, max: 100 });
    expect(tripProgress).toHaveAccessibilityValue({ now: 29, max: 100 });
  });

  it("shows only the balance of a cofrinho with no target", async () => {
    mockApi({ ...cofrinhosMockFixture, items: [cofrinhosMockFixture.items[2]] });
    await renderCard();

    expect(await screen.findByText("Notebook")).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s800,00$/)).toBeOnTheScreen();
    expect(screen.queryByText(/ de /)).not.toBeOnTheScreen();
  });

  it("calls the money saved outside the cofrinhos Reserva Livre", async () => {
    const livre = { ...cofrinhosMockFixture.items[2], name: "Sem objetivo", parent: true };
    mockApi({ ...cofrinhosMockFixture, items: [livre] });
    await renderCard();

    expect(await screen.findByText("Reserva Livre")).toBeOnTheScreen();
    expect(screen.queryByText("Sem objetivo")).not.toBeOnTheScreen();
  });

  it("shows only Guardado when there is no cofrinho", async () => {
    mockApi({ total_saved: "0.00", saved_this_month: "0.00", items: [] });
    await renderCard();

    expect(await screen.findByText("Guardado")).toBeOnTheScreen();
    expect(screen.getByText(/R\$\s0,00/)).toBeOnTheScreen();
    expect(screen.queryByText("Reserva de emergência")).not.toBeOnTheScreen();
  });

  it("opens Economia when the card is pressed", async () => {
    mockApi();
    const user = await renderCard();

    await screen.findByText("Economia");
    await user.press(screen.getByRole("button"));
    expect(router.push).toHaveBeenCalledWith("/(tabs)/savings");
  });

  it("retries the cofrinhos inline when they fail", async () => {
    const spy = mockApi(offline);
    const user = await renderCard();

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
