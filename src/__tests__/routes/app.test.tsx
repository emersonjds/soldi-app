import * as LocalAuthentication from "expo-local-authentication";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";

import RootLayout from "@/app/_layout";
import SignInScreen from "@/app/(auth)/sign-in";
import TabsLayout from "@/app/(tabs)/_layout";
import AddTab from "@/app/(tabs)/add";
import MonthScreen from "@/app/(tabs)/month";
import SavingsScreen from "@/app/(tabs)/savings";
import SettingsScreen from "@/app/(tabs)/settings";
import SpendingScreen from "@/app/(tabs)/spending";
import AddTransactionScreen from "@/app/add-transaction";
import BillsScreen from "@/app/bills";
import Index from "@/app/index";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { useLockStore } from "@/entities/session/lock";
import { api, type Schemas } from "@/shared/api/client";

jest.mock("@/global.css", () => ({}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
}));

const mockedAuthentication = jest.mocked(LocalAuthentication);

const promptResolvesTo = (success: boolean) => {
  mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
  mockedAuthentication.isEnrolledAsync.mockResolvedValue(true);
  mockedAuthentication.authenticateAsync.mockResolvedValue(
    success ? { success: true } : { success: false, error: "user_cancel" },
  );
};

beforeEach(() => {
  useLockStore.setState({ locked: false, backgroundedAt: null });
  useSelectedMonth.setState({ month: "2026-11" });
});

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: true,
};

const responseOf = (status: number) => new Response(null, { status });

const monthView = (month: string, days: Schemas["Day"][] = []): Schemas["MonthView"] => ({
  month,
  balance_today: "1234.56",
  balance_today_tier: "green",
  projected_balance: "1234.56",
  projected_tier: "green",
  bills_of_month: [],
  days,
  savings: { saved: "0.00" },
  totals: { income: "0.00", performance: "0.00", saved: "0.00", spent: "0.00" },
});

const today: Schemas["Day"] = {
  date: "2026-11-15",
  balance: "1234.56",
  bills: "0.00",
  daily: "0.00",
  income: "0.00",
  previsto: "0.00",
  projected_balance: "1234.56",
  projected_tier: "green",
  tier: "green",
  withdrawn: "0.00",
  is_future: false,
  is_today: true,
};

const appRoutes = {
  _layout: RootLayout,
  index: Index,
  "(auth)/sign-in": SignInScreen,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/month": MonthScreen,
  "(tabs)/spending": SpendingScreen,
  "(tabs)/add": AddTab,
  "(tabs)/savings": SavingsScreen,
  "(tabs)/settings": SettingsScreen,
  "add-transaction": AddTransactionScreen,
  bills: BillsScreen,
};

describe("sign-in route", () => {
  beforeEach(() => useLockStore.getState().lock());
  afterEach(() => jest.restoreAllMocks());

  it("opens the month screen after a successful sign-in", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: user, error: undefined, response: new Response(null, { status: 200 }) });
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: undefined, error: { detail: "x" }, response: new Response(null, { status: 500 }) });
    const router = await renderRouter(appRoutes, { initialUrl: "/sign-in" });

    expect(screen.getByText("Entre para ver seu termômetro do mês")).toBeOnTheScreen();
    const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(router.getPathname()).toBe("/month");
    expect(screen.queryByText("O Soldi está bloqueado")).not.toBeOnTheScreen();
    expect(mockedAuthentication.authenticateAsync).not.toHaveBeenCalled();
  });

  it("stores the session cookie from the real response before opening the month screen", async () => {
    const store = jest.mocked(SecureStore);
    store.getItemAsync.mockResolvedValue(null);
    const pathnamesWhenCookieSaved: string[] = [];
    let router: Awaited<ReturnType<typeof renderRouter>> | undefined;
    store.setItemAsync.mockImplementation(async () => {
      pathnamesWhenCookieSaved.push(router?.getPathname() ?? "");
    });
    jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      const json = { "content-type": "application/json" };
      if (url.endsWith("/api/auth/sign-in")) {
        return new Response(JSON.stringify(user), {
          status: 200,
          headers: { ...json, "set-cookie": "__Host-soldi_session=abc; Path=/; HttpOnly; Secure" },
        });
      }
      return new Response(JSON.stringify(monthView("2026-11")), { status: 200, headers: json });
    });
    router = await renderRouter(appRoutes, { initialUrl: "/sign-in" });

    const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(store.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=abc");
    expect(pathnamesWhenCookieSaved).toEqual(["/sign-in"]);
    expect(router.getPathname()).toBe("/month");
  });
});

describe("app entry", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends a visitor without a stored session to sign-in", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Entre para ver seu termômetro do mês")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("asks a signed-in user for biometrics on cold start, then opens the month screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(true);
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest
      .spyOn(api, "GET")
      .mockResolvedValueOnce({ data: user, error: undefined, response: responseOf(200) })
      .mockResolvedValueOnce({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Nenhum lançamento neste mês ainda.")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/month");
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it("keeps the month behind the lock screen when biometrics fail on cold start", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Entrar com senha" })).toBeOnTheScreen();
    expect(screen.queryByText("Mês")).not.toBeOnTheScreen();
  });

  it("shows a spinner while the session is being checked", async () => {
    jest.mocked(SecureStore).getItemAsync.mockReturnValue(new Promise(() => undefined));

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(router.getPathname()).toBe("/");
    expect(screen.queryByText("Entrar")).not.toBeOnTheScreen();
  });
});

describe("lançar route", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a deep link to Lançar behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/add-transaction" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Salvar")).not.toBeOnTheScreen();
  });
});

describe("add tab route", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends a deep link to the add tab on to Lançar", async () => {
    jest.spyOn(api, "GET").mockResolvedValue({ data: [], error: undefined, response: responseOf(200) });

    const router = await renderRouter(appRoutes, { initialUrl: "/add" });

    expect(router.getPathname()).toBe("/add-transaction");
  });
});

describe("contas fixas route", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a deep link to Contas fixas behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/bills" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Nova conta fixa")).not.toBeOnTheScreen();
  });
});

describe("month screen", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("shows the balance of today once the month loads", async () => {
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11", [today]), error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(screen.getByText("novembro de 2026")).toBeOnTheScreen();
    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.getByText(/1\.234,56/)).toBeOnTheScreen();
    expect(screen.queryByText("Sair")).not.toBeOnTheScreen();
  });

  it("moves to the previous and next months", async () => {
    const getSpy = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByLabelText("Mês anterior"));
    expect(screen.getByText("outubro de 2026")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Próximo mês"));
    await fireEvent.press(screen.getByLabelText("Próximo mês"));
    expect(screen.getByText("dezembro de 2026")).toBeOnTheScreen();
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-10" } } });
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-12" } } });
  });

  it("opens the settings tab", async () => {
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });
    await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByText("Ajustes"));

    expect(await screen.findByRole("button", { name: "Contas fixas" })).toBeOnTheScreen();
  });
});

describe("tab bar", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const monthLoads = () =>
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });

  it("shows the five tabs with the Lançar button in the middle", async () => {
    monthLoads();
    await renderRouter(appRoutes, { initialUrl: "/month" });

    for (const label of ["Mês", "Para onde vai", "Economia", "Ajustes"]) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    expect(screen.getByRole("button", { name: "Lançar" })).toBeOnTheScreen();
  });

  it.each(["/month", "/spending", "/savings", "/settings"])(
    "opens Lançar from the center button on %s",
    async (initialUrl) => {
      monthLoads();
      const router = await renderRouter(appRoutes, { initialUrl });

      await fireEvent.press(screen.getByRole("button", { name: "Lançar" }));

      expect(router.getPathname()).toBe("/add-transaction");
    },
  );

  it("keeps the month picked on Mês when opening Para onde vai", async () => {
    monthLoads();
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByLabelText("Próximo mês"));
    await fireEvent.press(screen.getByText("Para onde vai"));

    expect(router.getPathname()).toBe("/spending");
    expect(screen.getByRole("header", { name: "Para onde vai" })).toBeOnTheScreen();
    expect(screen.getAllByText("dezembro de 2026").length).toBeGreaterThan(0);
    expect(screen.queryByText("novembro de 2026")).not.toBeOnTheScreen();
  });
});

describe("settings screen", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("opens Contas fixas from Ajustes", async () => {
    jest.spyOn(api, "GET").mockImplementation((path) =>
      Promise.resolve({
        data: path === "/api/months/{month}" ? monthView("2026-11") : [],
        error: undefined,
        response: responseOf(200),
      }),
    );
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(screen.getByRole("button", { name: "Contas fixas" }));

    expect(router.getPathname()).toBe("/bills");
    expect(await screen.findByText("Nenhuma conta fixa ainda")).toBeOnTheScreen();
  });

  it("signs out, clearing the stored session and returning to sign-in", async () => {
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(screen.getByRole("button", { name: "Sair" }));

    expect(jest.mocked(SecureStore).deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(await screen.findByText("Entre para ver seu termômetro do mês")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("signs out locally and returns to sign-in when the server cannot be reached", async () => {
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: monthView("2026-11"), error: undefined, response: responseOf(200) });
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(screen.getByRole("button", { name: "Sair" }));

    expect(await screen.findByText("Entre para ver seu termômetro do mês")).toBeOnTheScreen();
    expect(jest.mocked(SecureStore).deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("never shows the previous account's month after another account signs in", async () => {
    const otherUser: Schemas["User"] = {
      ...user,
      id: "7f1c2b8e-0000-4000-8000-000000000002",
      email: "bia@example.com",
    };
    jest
      .spyOn(api, "GET")
      .mockResolvedValueOnce({ data: monthView("2026-11", [today]), error: undefined, response: responseOf(200) })
      .mockResolvedValue({
        data: { ...monthView("2026-11", [today]), balance_today: "50.00" },
        error: undefined,
        response: responseOf(200),
      });
    jest
      .spyOn(api, "POST")
      .mockResolvedValueOnce({ data: undefined, error: undefined, response: responseOf(204) })
      .mockResolvedValueOnce({ data: otherUser, error: undefined, response: responseOf(200) });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });
    expect(await screen.findByText(/1\.234,56/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Ajustes"));
    await fireEvent.press(await screen.findByRole("button", { name: "Sair" }));
    await screen.findByText("Entre para ver seu termômetro do mês");
    const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
    await fireEvent.changeText(emailInput, "bia@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(router.getPathname()).toBe("/month");
    expect(screen.queryByText(/1\.234,56/)).not.toBeOnTheScreen();
    expect(await screen.findByText(/50,00/)).toBeOnTheScreen();
  });
});

describe("month screen without a fixed clock", () => {
  afterEach(() => jest.restoreAllMocks());

  it("offers a retry when the month still fails after the automatic retry", async () => {
    jest
      .spyOn(api, "GET")
      .mockResolvedValueOnce({ data: undefined, error: { detail: "Boom" }, response: responseOf(500) })
      .mockResolvedValueOnce({ data: undefined, error: { detail: "Boom" }, response: responseOf(500) })
      .mockResolvedValueOnce({ data: monthView("2026-11", [today]), error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(await screen.findByText("Não foi possível carregar o mês.", {}, { timeout: 3000 })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Tentar de novo"));
    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
  });
});
