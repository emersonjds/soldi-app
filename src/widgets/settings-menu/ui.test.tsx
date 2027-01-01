import { render, screen, userEvent } from "@testing-library/react-native";
import Constants from "expo-constants";
import { router } from "expo-router";

import { useAppearanceStore } from "@/entities/appearance/model";
import { api, type Schemas } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { SettingsMenu } from "./ui";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => "__Host-soldi_session=abc"),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => false },
}));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { version: "0.1.0" } } }));

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: true,
  admin: false,
  features: [],
};

const settings: Schemas["Settings"] = {
  currency: "BRL",
  daily_estimate: null,
  daily_estimate_on: false,
  opening_balance: "0.00",
  opening_date: "2026-11-01",
  savings_target_pct: null,
  tier_red: "-500.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
};

const mockApi = (session = user) =>
  jest.spyOn(api, "GET").mockImplementation((path) =>
    Promise.resolve({
      data: path === "/api/settings" ? settings : session,
      error: undefined,
      response: new Response(),
    }),
  );

const renderMenu = async () => {
  await render(<SettingsMenu />, { wrapper: createWrapper() });
  await screen.findByText("ana@example.com");
  return userEvent.setup();
};

afterEach(() => {
  jest.restoreAllMocks();
  useAppearanceStore.setState({ choice: "light" });
});

describe("SettingsMenu", () => {
  it("groups the rows with the thermometer and account captions and the app version", async () => {
    mockApi();
    await renderMenu();

    expect(screen.getByRole("header", { name: "Ajustes" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Minha conta, ana@example.com" })).toBeOnTheScreen();
    for (const section of ["Organização", "Termômetro", "Dados", "Ajuda", "Conta"]) {
      expect(screen.getByText(section)).toBeOnTheScreen();
    }
    const titles = screen.getAllByText(/^(Termômetro|Aparência|Lembretes)$/).map((title) => title.props.children);
    expect(titles).toEqual(["Termômetro", "Aparência", "Aparência", "Lembretes"]);
    expect(await screen.findByText(/^Crítico abaixo de .*500,00$/)).toBeOnTheScreen();
    expect(screen.getByText("Versão 0.1.0")).toBeOnTheScreen();
  });

  it("leaves the version line out when the build has no version", async () => {
    mockApi();
    const noConfig = jest.replaceProperty(Constants, "expoConfig", null);
    await renderMenu();

    expect(screen.queryByText(/^Versão/)).not.toBeOnTheScreen();
    noConfig.restore();
  });

  it.each([
    ["Contas fixas", "/bills"],
    ["Cartões", "/cards"],
    ["Categorias", "/categories"],
    ["Faixas e saldo inicial", "/thermometer"],
    ["Aparência, Claro", "/settings/appearance"],
    ["Apagar lançamentos", "/settings/erase-transactions"],
    ["Tour de boas-vindas", "/tour?replay=1"],
    ["Minha conta", "/account"],
  ])("opens %s", async (label, route) => {
    mockApi();
    const press = await renderMenu();

    await press.press(screen.getByRole("button", { name: new RegExp(`^${label}`) }));

    expect(router.push).toHaveBeenCalledWith(route);
  });

  it("captions Cartões only with the cards feature", async () => {
    mockApi();
    await renderMenu();
    expect(screen.getByRole("button", { name: "Cartões" })).toBeOnTheScreen();
    await screen.unmount();

    mockApi({ ...user, features: ["cards"] });
    const press = await renderMenu();
    await press.press(screen.getByRole("button", { name: "Cartões, Faturas de cada cartão" }));
    expect(router.push).toHaveBeenCalledWith("/cards");
  });

  it("opens Menus em teste for the owner, last before Sair", async () => {
    mockApi({ ...user, admin: true });
    const press = await renderMenu();

    expect(screen.getByText("Administração")).toBeOnTheScreen();
    const rows = screen.getAllByRole("button").map((row) => row.props.accessibilityLabel);
    expect(rows.slice(-3)).toEqual(["Minha conta, ana@example.com", "Menus em teste, Quem vê cada menu", "Sair"]);
    await press.press(screen.getByRole("button", { name: "Menus em teste, Quem vê cada menu" }));

    expect(router.push).toHaveBeenCalledWith("/settings/menus");
  });

  it("has no Administração for anyone else", async () => {
    mockApi();
    await renderMenu();

    expect(screen.queryByText("Administração")).not.toBeOnTheScreen();
    expect(screen.queryByText("Menus em teste")).not.toBeOnTheScreen();
  });

  it.each([
    ["light", "Claro"],
    ["dark", "Escuro"],
    ["auto", "Automático"],
  ] as const)("captions Aparência with the %s choice as %s", async (choice, caption) => {
    mockApi();
    useAppearanceStore.setState({ choice });
    await renderMenu();

    expect(screen.getByRole("button", { name: `Aparência, ${caption}` })).toBeOnTheScreen();
    expect(screen.getByText(caption)).toBeOnTheScreen();
  });

  it("asks before signing out, inside the screen, and Cancelar takes it back", async () => {
    mockApi();
    const signOut = jest.spyOn(api, "POST");
    const press = await renderMenu();

    await press.press(screen.getByRole("button", { name: "Sair" }));
    expect(screen.getByText("Sair da conta?")).toBeOnTheScreen();
    await press.press(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByText("Sair da conta?")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sair" })).toBeOnTheScreen();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("signs out after the confirm", async () => {
    mockApi();
    const signOut = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    const press = await renderMenu();

    await press.press(screen.getByRole("button", { name: "Sair" }));
    expect(signOut).not.toHaveBeenCalled();
    await press.press(screen.getByRole("button", { name: "Sair" }));

    expect(signOut).toHaveBeenCalledWith("/api/auth/sign-out");
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
  });
});
