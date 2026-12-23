import { act, render, screen, userEvent } from "@testing-library/react-native";
import { usePreventRemove } from "expo-router";

import { monthViewFixture } from "@/entities/month/fixtures";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { EditThermometer } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({ usePreventRemove: jest.fn() }));

const settings: Schemas["Settings"] = {
  currency: "BRL",
  daily_estimate: null,
  daily_estimate_on: false,
  opening_balance: "1200.00",
  opening_date: "2026-11-01",
  savings_target_pct: null,
  tier_red: "-500.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
};

const ok = (data: unknown) => Promise.resolve({ data, error: undefined, response: new Response() });

const mockApi = (reply: Schemas["Settings"] | Error = settings) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    if (path === "/api/months/{month}") return ok({ ...monthViewFixture, balance_today: "1500.00" });
    return reply instanceof Error ? Promise.reject(reply) : ok(reply);
  });

const renderThermometer = async () => {
  await render(<EditThermometer />, { wrapper: createWrapper() });
  await screen.findByText("Crítico abaixo de");
  return userEvent.setup();
};

const row = (label: string) => screen.getByRole("button", { name: new RegExp(`^${label}`) });
const saveButton = () => screen.getByTestId("thermometer-save");
const typeKeys = async (user: ReturnType<typeof userEvent.setup>, keys: string[]) => {
  for (const key of keys) await user.press(screen.getByText(key));
};
const eraseAll = async (user: ReturnType<typeof userEvent.setup>) => {
  for (let index = 0; index < 8; index += 1) await user.press(screen.getByRole("button", { name: "Apagar" }));
};
const lastPreventRemove = () => jest.mocked(usePreventRemove).mock.calls.at(-1);
const leaveBy = async (type: string) => {
  const repeat = jest.fn();
  await act(async () => lastPreventRemove()?.[1]?.({ data: { action: { type } }, repeat }));
  return repeat;
};

beforeEach(() => useToastStore.setState({ toast: null }));
afterEach(() => jest.restoreAllMocks());

describe("EditThermometer", () => {
  it("shows the four bounds, the opening balance, today's tier and Salvar off until something changes", async () => {
    mockApi();
    await renderThermometer();

    expect(screen.getByText("O saldo de cada dia ganha uma cor conforme estas faixas.")).toBeOnTheScreen();
    expect(row("Crítico abaixo de")).toHaveAccessibleName(/500,00/);
    expect(row("Confortável abaixo de")).toHaveAccessibleName(/2\.000,00/);
    expect(row("Saldo inicial")).toHaveAccessibleName(/1\.200,00/);
    expect(screen.getByText("Acima disso: Folga")).toBeOnTheScreen();
    expect(screen.getByText("Quanto você tinha quando começou a usar o Soldi.")).toBeOnTheScreen();
    expect(await screen.findByLabelText("Termômetro: faixa Confortável")).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
  });

  it("keeps Dólar, Libra and Euro unselectable and read as em breve", async () => {
    mockApi();
    await renderThermometer();

    expect(screen.getByRole("radio", { name: "Real" })).toBeChecked();
    for (const currency of ["Dólar", "Libra", "Euro"]) {
      expect(screen.getByRole("radio", { name: `${currency}, em breve` })).toBeDisabled();
    }
  });

  it("moves the preview while a bound is typed and saves every bound as a decimal string", async () => {
    mockApi();
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: { ...settings, tier_yellow: "1600.00" }, error: undefined, response: new Response() });
    const user = await renderThermometer();

    await user.press(row("Apertado abaixo de"));
    await eraseAll(user);
    await typeKeys(user, ["1", "6", "0", "0", "0", "0"]);

    expect(row("Apertado abaixo de")).toHaveAccessibleName(/1\.600,00/);
    expect(screen.getByLabelText("Termômetro: faixa Apertado")).toBeOnTheScreen();
    expect(lastPreventRemove()?.[0]).toBe(true);
    await user.press(saveButton());

    expect(patch).toHaveBeenCalledWith("/api/settings", {
      body: {
        tier_red: "-500.00",
        tier_zero: "0.00",
        tier_yellow: "1600.00",
        tier_green: "2000.00",
        opening_balance: "1200.00",
      },
    });
    expect(useToastStore.getState().toast?.message).toBe("Faixas salvas");
    expect(saveButton()).toBeDisabled();
  });

  it("flips a bound's sign with Inverter sinal", async () => {
    mockApi();
    const user = await renderThermometer();

    await user.press(row("Saldo inicial"));
    await user.press(screen.getByRole("button", { name: "Inverter sinal" }));

    expect(row("Saldo inicial")).toHaveAccessibleName(/-\s?R\$\s1\.200,00|R\$\s-1\.200,00/);
    await user.press(screen.getByText("5"));
    expect(row("Saldo inicial")).toHaveAccessibleName(/12\.000,05/);
    expect(saveButton()).toBeEnabled();
  });

  it("moves the preview by what the Saldo inicial edit adds to today's balance", async () => {
    mockApi();
    const user = await renderThermometer();
    expect(await screen.findByLabelText("Termômetro: faixa Confortável")).toBeOnTheScreen();

    await user.press(row("Saldo inicial"));
    await eraseAll(user);
    await typeKeys(user, ["1", "8", "0", "0", "0", "0"]);

    expect(row("Saldo inicial")).toHaveAccessibleName(/1\.800,00/);
    expect(screen.getByLabelText("Termômetro: faixa Folga")).toBeOnTheScreen();
  });

  it("blocks Salvar and names the bound out of order", async () => {
    mockApi();
    const user = await renderThermometer();

    await user.press(row("Atenção abaixo de"));
    await typeKeys(user, ["5", "0", "0", "0", "0", "0"]);

    expect(screen.getByText("Cada faixa precisa ser maior que a anterior.")).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
  });

  it("keeps the edits and says so when the save fails", async () => {
    mockApi();
    jest.spyOn(api, "PATCH").mockRejectedValue(new TypeError("Network request failed"));
    const user = await renderThermometer();

    await user.press(row("Crítico abaixo de"));
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    await user.press(saveButton());

    expect(useToastStore.getState().toast).toEqual({
      message: "Não foi possível salvar. Tente de novo.",
      tone: "error",
    });
    expect(row("Crítico abaixo de")).toHaveAccessibleName(/50,00/);
    expect(saveButton()).toBeEnabled();
  });

  const renderEdited = async () => {
    mockApi();
    const user = await renderThermometer();
    await user.press(row("Crítico abaixo de"));
    await user.press(screen.getByRole("button", { name: "Apagar" }));
    return user;
  };

  it.each(["GO_BACK", "POP"])("asks on the screen itself before %s discards unsaved changes", async (type) => {
    const user = await renderEdited();

    const repeat = await leaveBy(type);
    expect(screen.getByText("Descartar alterações?")).toBeOnTheScreen();
    expect(repeat).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Descartar" }));

    expect(repeat).toHaveBeenCalledTimes(1);
  });

  it("keeps the edits on Continuar editando", async () => {
    const user = await renderEdited();

    const repeat = await leaveBy("GO_BACK");
    await user.press(screen.getByRole("button", { name: "Continuar editando" }));

    expect(repeat).not.toHaveBeenCalled();
    expect(screen.queryByText("Descartar alterações?")).not.toBeOnTheScreen();
    expect(row("Crítico abaixo de")).toHaveAccessibleName(/50,00/);
    expect(saveButton()).toBeEnabled();
  });

  it.each(["POP_TO_TOP", "REPLACE"])("lets an ended session leave by %s without asking", async (type) => {
    await renderEdited();

    const repeat = await leaveBy(type);

    expect(repeat).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Descartar alterações?")).not.toBeOnTheScreen();
  });

  it("offers a retry when the settings fail to load", async () => {
    mockApi(new TypeError("Network request failed"));
    await render(<EditThermometer />, { wrapper: createWrapper() });

    expect(await screen.findByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeOnTheScreen();
  });

  it("shows a skeleton while the settings load", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    await render(<EditThermometer />, { wrapper: createWrapper() });

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true }).length).toBeGreaterThan(0);
  });
});
