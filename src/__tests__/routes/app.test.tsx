import * as Haptics from "expo-haptics";
import * as LocalAuthentication from "expo-local-authentication";
import { NavigationBar } from "expo-navigation-bar";
import { router as navigation, useTheme } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";
import { AppState, type AppStateStatus, DeviceEventEmitter, Text } from "react-native";

import RootLayout from "@/app/_layout";
import ResetPasswordScreen from "@/app/(auth)/reset-password";
import SignInScreen from "@/app/(auth)/sign-in";
import SignUpScreen from "@/app/(auth)/sign-up";
import TabsLayout from "@/app/(tabs)/_layout";
import AddTab from "@/app/(tabs)/add";
import MonthScreen from "@/app/(tabs)/month";
import SavingsScreen from "@/app/(tabs)/savings";
import SettingsScreen from "@/app/(tabs)/settings";
import SpendingScreen from "@/app/(tabs)/spending";
import AccountRoute from "@/app/account";
import ChangePasswordScreen from "@/app/account/change-password";
import DeleteAccountScreen from "@/app/account/delete";
import AddTransactionScreen from "@/app/add-transaction";
import BillsScreen from "@/app/bills";
import EditBillScreen from "@/app/bills/[id]/edit";
import BillMonthScreen from "@/app/bills/[id]/month";
import PayBillScreen from "@/app/bills/[id]/pay";
import NewBillScreen from "@/app/bills/new";
import CanIAffordScreen from "@/app/can-i-afford";
import CardsScreen from "@/app/cards";
import EditCardScreen from "@/app/cards/[id]/edit";
import FaturaScreen from "@/app/cards/[id]/index";
import NewCardScreen from "@/app/cards/new";
import CofrinhoMovementsScreen from "@/app/cofrinhos/[id]/movements";
import SaveToCofrinhoScreen from "@/app/cofrinhos/[id]/save";
import WithdrawFromCofrinhoScreen from "@/app/cofrinhos/[id]/withdraw";
import NewCofrinhoScreen from "@/app/cofrinhos/new";
import Index from "@/app/index";
import OnboardingScreen from "@/app/onboarding";
import RemindersPromptScreen from "@/app/reminders-prompt";
import AppearanceScreen from "@/app/settings/appearance";
import EraseTransactionsScreen from "@/app/settings/erase-transactions";
import MenusScreen from "@/app/settings/menus";
import ThermometerScreen from "@/app/thermometer";
import TourScreen from "@/app/tour";
import EditTransactionScreen from "@/app/transaction/[id]";
import TransactionsScreen from "@/app/transactions";
import { useAppearanceStore } from "@/entities/appearance/model";
import { cofrinhosMockFixture } from "@/entities/cofrinho/fixtures";
import { forecastMockFixture } from "@/entities/forecast/fixtures";
import { monthViewFixture } from "@/entities/month/fixtures";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { categoryReportMockFixture } from "@/entities/report/fixtures";
import { useLockStore } from "@/entities/session/lock";
import { savingsEntriesFixture, transactionsMockFixture } from "@/entities/transaction/fixtures";
import { api, type Schemas } from "@/shared/api/client";

jest.mock("@/global.css", () => ({}));
jest.mock("react-native/Libraries/Utilities/NativeAppearance", () => ({
  __esModule: true,
  default: {
    getColorScheme: () => "light",
    setColorScheme: () => undefined,
    addListener: () => undefined,
    removeListeners: () => undefined,
  },
}));
jest.mock("expo-navigation-bar", () => ({ NavigationBar: jest.fn(() => null) }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  useLastNotificationResponse: () => null,
  getPermissionsAsync: jest.fn(async () => ({ granted: false, status: "undetermined" })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  PermissionStatus: { DENIED: "denied" },
}));
jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItem: jest.fn(() => "dark"),
  setItem: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
}));

const appearanceAtLaunch = useAppearanceStore.getState().choice;

const mockedAuthentication = jest.mocked(LocalAuthentication);

const promptResolvesTo = (success: boolean) => {
  mockedAuthentication.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG);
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
  admin: false,
  features: [],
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

const nubankCard: Schemas["Bill"] = {
  id: "5b0c2d3e-0000-4000-8000-0000000000c1",
  category_id: "cards",
  name: "Nubank",
  amount: null,
  due_day: 15,
  closing_day: 8,
  active: true,
  variable: false,
};

const nubankFatura: Schemas["CardFatura"] = {
  month: "2026-11",
  total: "312.40",
  carried: "0.00",
  paid: "0.00",
  entries: [],
  ahead: [],
};

const failure = new Error("500");

/** One reply per API path; an Error in `overrides` answers that path with a 500. */
const mockApi = (overrides: Record<string, unknown> = {}) =>
  jest.spyOn(api, "GET").mockImplementation((path) => {
    const replies: Record<string, unknown> = {
      "/api/auth/me": user,
      "/api/months/{month}": monthView("2026-11", [today]),
      "/api/transactions": [],
      "/api/forecast": forecastMockFixture,
      "/api/reports/categories": categoryReportMockFixture,
      "/api/cofrinhos": cofrinhosMockFixture,
      "/api/settings": settings,
      "/api/categories": [],
      "/api/bills": [],
      ...overrides,
    };
    const reply = replies[path];
    return Promise.resolve(
      reply instanceof Error
        ? { data: undefined, error: { detail: reply.message }, response: responseOf(500) }
        : { data: reply, error: undefined, response: responseOf(200) },
    );
  });

const tab = (label: string) => screen.getByRole(/^(button|tab)$/, { name: new RegExp(`^${label}(, tab|$)`) });

const signOutFromAjustes = async () => {
  await fireEvent.press(await screen.findByRole("button", { name: "Sair" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Sair" }));
};

const appRoutes = {
  _layout: RootLayout,
  index: Index,
  "(auth)/sign-in": SignInScreen,
  "(auth)/sign-up": SignUpScreen,
  "(auth)/reset-password": ResetPasswordScreen,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/month": MonthScreen,
  "(tabs)/spending": SpendingScreen,
  "(tabs)/add": AddTab,
  "(tabs)/savings": SavingsScreen,
  "(tabs)/settings": SettingsScreen,
  account: AccountRoute,
  "account/change-password": ChangePasswordScreen,
  "account/delete": DeleteAccountScreen,
  "add-transaction": AddTransactionScreen,
  "can-i-afford": CanIAffordScreen,
  bills: BillsScreen,
  "bills/new": NewBillScreen,
  "bills/[id]/edit": EditBillScreen,
  "bills/[id]/pay": PayBillScreen,
  "bills/[id]/month": BillMonthScreen,
  cards: CardsScreen,
  "cards/[id]/index": FaturaScreen,
  "cards/[id]/edit": EditCardScreen,
  "cards/new": NewCardScreen,
  "reminders-prompt": RemindersPromptScreen,
  "cofrinhos/new": NewCofrinhoScreen,
  "cofrinhos/[id]/movements": CofrinhoMovementsScreen,
  "cofrinhos/[id]/save": SaveToCofrinhoScreen,
  "cofrinhos/[id]/withdraw": WithdrawFromCofrinhoScreen,
  onboarding: OnboardingScreen,
  "settings/appearance": AppearanceScreen,
  "settings/erase-transactions": EraseTransactionsScreen,
  "settings/menus": MenusScreen,
  thermometer: ThermometerScreen,
  tour: TourScreen,
  transactions: TransactionsScreen,
  "transaction/[id]": EditTransactionScreen,
};

describe("appearance", () => {
  const NavigationTheme = () => <Text>{useTheme().dark ? "navigation dark" : "navigation light"}</Text>;
  const navigationButtons = () => jest.mocked(NavigationBar).mock.lastCall?.[0].style;

  afterEach(() => act(() => useAppearanceStore.getState().choose("light")));

  it("applies the stored choice before the first render", () => {
    expect(appearanceAtLaunch).toBe("dark");
  });

  it("turns the native header and screen container with the choice", async () => {
    mockApi();
    await renderRouter({ _layout: RootLayout, index: NavigationTheme }, { initialUrl: "/" });

    await act(() => useAppearanceStore.getState().choose("dark"));
    expect(screen.getByText("navigation dark")).toBeOnTheScreen();

    await act(() => useAppearanceStore.getState().choose("light"));
    expect(screen.getByText("navigation light")).toBeOnTheScreen();
  });

  it("keeps the clock and battery readable on each choice", async () => {
    mockApi();
    await renderRouter({ _layout: RootLayout, index: NavigationTheme }, { initialUrl: "/" });

    await act(() => useAppearanceStore.getState().choose("dark"));
    expect(JSON.stringify(screen.toJSON())).toContain('"statusBarStyle":"light"');

    await act(() => useAppearanceStore.getState().choose("light"));
    expect(JSON.stringify(screen.toJSON())).toContain('"statusBarStyle":"dark"');
  });

  it("keeps the Android navigation buttons readable on each choice", async () => {
    mockApi();
    await act(() => useAppearanceStore.getState().choose("light"));
    await renderRouter({ _layout: RootLayout, index: NavigationTheme }, { initialUrl: "/" });
    expect(navigationButtons()).toBe("dark");

    await act(() => useAppearanceStore.getState().choose("dark"));
    expect(navigationButtons()).toBe("light");

    await act(() => useAppearanceStore.getState().choose("light"));
    expect(navigationButtons()).toBe("dark");
  });

  it("turns the Android navigation buttons with the device in Automático", async () => {
    mockApi();
    await act(() => useAppearanceStore.getState().choose("auto"));
    await renderRouter({ _layout: RootLayout, index: NavigationTheme }, { initialUrl: "/" });

    await act(() => DeviceEventEmitter.emit("appearanceChanged", { colorScheme: "dark" }));
    expect(navigationButtons()).toBe("light");

    await act(() => DeviceEventEmitter.emit("appearanceChanged", { colorScheme: "light" }));
    expect(navigationButtons()).toBe("dark");
  });
});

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

    expect(screen.getByText("Seu mês no verde.")).toBeOnTheScreen();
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

    expect(store.setItemAsync).toHaveBeenCalledWith("soldi-session-cookie", "__Host-soldi_session=abc", {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    expect(pathnamesWhenCookieSaved).toEqual(["/sign-in"]);
    expect(router.getPathname()).toBe("/month");
  });

  it("creates an account from Entrar and lands signed in on the month screen", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: user, error: undefined, response: new Response(null, { status: 201 }) });
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: undefined, error: { detail: "x" }, response: new Response(null, { status: 500 }) });
    const router = await renderRouter(appRoutes, { initialUrl: "/sign-in" });

    await fireEvent.press(screen.getByRole("link", { name: "Criar conta" }));
    expect(router.getPathname()).toBe("/sign-up");
    await fireEvent.changeText(screen.getByTestId("sign-up-name"), "Ana");
    await fireEvent.changeText(screen.getByTestId("sign-up-email"), "ana@example.com");
    await fireEvent.changeText(screen.getByTestId("sign-up-password"), "secret12");
    await fireEvent.changeText(screen.getByTestId("sign-up-password-confirmation"), "secret12");
    await fireEvent.press(screen.getByRole("button", { name: "Criar conta" }));

    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-up", expect.anything());
    expect(router.getPathname()).toBe("/month");
    expect(screen.queryByText("O Soldi está bloqueado")).not.toBeOnTheScreen();
  });

  it("opens Redefinir senha from Esqueci minha senha and comes back to Entrar", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    const router = await renderRouter(appRoutes, { initialUrl: "/sign-in" });

    await fireEvent.press(screen.getByRole("link", { name: "Esqueci minha senha" }));
    expect(router.getPathname()).toBe("/reset-password");
    expect(screen.getByText("Redefinir senha")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));

    expect(router.getPathname()).toBe("/sign-in");
  });
});

describe("app entry", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends a visitor without a stored session to sign-in", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("asks a signed-in user for biometrics on cold start, then opens the month screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(true);
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi();

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Nenhum lançamento ainda")).toBeOnTheScreen();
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

describe("onboarding route", () => {
  afterEach(() => jest.restoreAllMocks());

  const newAccount = { ...user, onboarded: false, tour_seen: false };

  it("sends a signed-in user who never onboarded to onboarding", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": newAccount });

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Quanto você tem hoje?")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding");
  });

  it("goes from Criar conta straight to onboarding", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    jest.spyOn(api, "POST").mockResolvedValue({ data: newAccount, error: undefined, response: responseOf(201) });
    const router = await renderRouter(appRoutes, { initialUrl: "/sign-up" });

    await fireEvent.changeText(screen.getByTestId("sign-up-name"), "Ana");
    await fireEvent.changeText(screen.getByTestId("sign-up-email"), "ana@example.com");
    await fireEvent.changeText(screen.getByTestId("sign-up-password"), "secret12");
    await fireEvent.changeText(screen.getByTestId("sign-up-password-confirmation"), "secret12");
    await fireEvent.press(screen.getByRole("button", { name: "Criar conta" }));

    expect(router.getPathname()).toBe("/onboarding");
    expect(screen.getByText("Quanto você tem hoje?")).toBeOnTheScreen();
  });

  it("unlocks before onboarding on a cold start", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": newAccount });

    await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Quanto você tem hoje?")).not.toBeOnTheScreen();
    await act(async () => useLockStore.getState().unlock());
    expect(screen.getByText("Quanto você tem hoje?")).toBeOnTheScreen();
  });

  it("never shows onboarding to an account already onboarded, e.g. on the web", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi();

    const router = await renderRouter(appRoutes, { initialUrl: "/onboarding" });

    expect(await screen.findByText("Nenhum lançamento ainda")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/month");
  });
});

describe("tour route", () => {
  afterEach(() => jest.restoreAllMocks());

  const noContent = { data: undefined, error: undefined, response: responseOf(204) };

  it("walks a new account from onboarding through the tour to Mês, once", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": { ...user, onboarded: false, tour_seen: false } });
    const postSpy = jest
      .spyOn(api, "POST")
      .mockImplementation((path) =>
        Promise.resolve(
          path === "/api/onboarding"
            ? { data: { ...user, tour_seen: false }, error: undefined, response: responseOf(200) }
            : noContent,
        ),
      );
    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    await fireEvent.press(await screen.findByRole("button", { name: "Continuar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Pular por agora" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Entradas")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/tour");
    for (let page = 0; page < 3; page++) await fireEvent.press(screen.getByRole("button", { name: "Próximo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Começar" }));

    expect(postSpy).toHaveBeenCalledWith("/api/me/tour-seen");
    expect(await screen.findByText("Nenhum lançamento ainda")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/month");
  });

  it("shows the tour on launch to an onboarded account that has not seen it", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": { ...user, tour_seen: false } });

    const router = await renderRouter(appRoutes, { initialUrl: "/" });

    expect(await screen.findByText("Entradas")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/tour");
  });

  it("sends a deep link to the tour on to onboarding when the account never onboarded", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": { ...user, onboarded: false, tour_seen: false } });

    const router = await renderRouter(appRoutes, { initialUrl: "/tour" });

    expect(await screen.findByText("Quanto você tem hoje?")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding");
  });

  it("keeps the tour behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi({ "/api/auth/me": { ...user, tour_seen: false } });

    await renderRouter(appRoutes, { initialUrl: "/tour" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Entradas")).not.toBeOnTheScreen();
  });

  it("replays the tour from Ajustes and goes back to Ajustes without recording it again", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    mockApi();
    const postSpy = jest.spyOn(api, "POST");
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(await screen.findByRole("button", { name: "Tour de boas-vindas" }));
    expect(await screen.findByText("Entradas")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Pular" }));

    expect(router.getPathname()).toBe("/settings");
    expect(postSpy).not.toHaveBeenCalled();
  });

  it.each(["/tour", "/onboarding"])("sends a signed-out deep link to %s to Entrar", async (initialUrl) => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);

    const router = await renderRouter(appRoutes, { initialUrl });

    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
  });
});

describe("onboarding gate", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(["/month", "/add-transaction", "/bills"])(
    "sends a deep link to %s on to onboarding when the account never onboarded",
    async (initialUrl) => {
      jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
      mockApi({ "/api/auth/me": { ...user, onboarded: false, tour_seen: false } });

      const router = await renderRouter(appRoutes, { initialUrl });

      expect(await screen.findByText("Quanto você tem hoje?")).toBeOnTheScreen();
      expect(router.getPathname()).toBe("/onboarding");
    },
  );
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

  it("selects the card of the cardId param", async () => {
    mockApi({ "/api/bills": [nubankCard] });

    await renderRouter(appRoutes, { initialUrl: `/add-transaction?cardId=${nubankCard.id}` });

    expect(await screen.findByRole("radio", { name: "Nubank" })).toBeChecked();
  });

  it("follows a link to another card while the sheet is open", async () => {
    mockApi({ "/api/bills": [nubankCard, { ...nubankCard, id: "card-inter", name: "Inter" }] });
    await renderRouter(appRoutes, { initialUrl: `/add-transaction?cardId=${nubankCard.id}` });
    expect(await screen.findByRole("radio", { name: "Nubank" })).toBeChecked();

    await act(() => navigation.setParams({ cardId: "card-inter" }));

    expect(await screen.findByRole("radio", { name: "Inter" })).toBeChecked();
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

describe("cartões routes", () => {
  afterEach(() => jest.restoreAllMocks());

  it("opens Novo cartão as its own route and closes back to Cartões, or onto it from a cold link", async () => {
    mockApi({ "/api/bills": [nubankCard] });
    const router = await renderRouter(appRoutes, { initialUrl: "/cards" });

    await fireEvent.press(await screen.findByRole("button", { name: "Novo cartão" }));
    expect(router.getPathname()).toBe("/cards/new");
    expect(await screen.findByLabelText("Nome")).toHaveDisplayValue("");
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/cards");

    await act(() => navigation.replace("/cards/new"));
    await fireEvent.press(await screen.findByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/cards");
  });

  it.each([
    ["/cards/new", "/reminders-prompt"],
    ["/cards/new?from=add", "/cards"],
  ] as const)("offers reminders after a card created at %s only when no draft waits below", async (href, landing) => {
    mockApi({ "/api/bills": [nubankCard] });
    jest.spyOn(api, "POST").mockResolvedValue({ data: nubankCard, error: undefined, response: responseOf(201) });
    const router = await renderRouter(appRoutes, { initialUrl: "/cards" });
    await screen.findByRole("button", { name: "Novo cartão" });
    await act(() => navigation.push(href));

    await fireEvent.changeText(await screen.findByLabelText("Nome"), "Nubank");
    await fireEvent.changeText(screen.getByLabelText("Dia que fecha"), "8");
    await fireEvent.changeText(screen.getByLabelText("Dia que vence"), "15");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(router.getPathname()).not.toBe("/cards/new"));
    await act(() => jest.advanceTimersByTimeAsync(50));
    expect(router.getPathname()).toBe(landing);
  });

  it("edits a card from its fatura and lands on Cartões after deleting it", async () => {
    mockApi({ "/api/bills": [nubankCard], "/api/months/{month}/faturas/{card_id}": nubankFatura });
    jest.spyOn(api, "DELETE").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    const router = await renderRouter(appRoutes, { initialUrl: "/cards" });
    await fireEvent.press(await screen.findByRole("button", { name: /^Nubank/ }));

    await fireEvent.press(await screen.findByRole("button", { name: "Editar cartão" }));
    expect(router.getPathname()).toBe(`/cards/${nubankCard.id}/edit`);
    expect(await screen.findByLabelText("Nome")).toHaveDisplayValue("Nubank");
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe(`/cards/${nubankCard.id}`);

    await fireEvent.press(await screen.findByRole("button", { name: "Editar cartão" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Excluir cartão" }));
    await fireEvent.press(screen.getByRole("button", { name: "Excluir" }));
    await screen.findByRole("button", { name: "Novo cartão" });
    expect(router.getPathname()).toBe("/cards");
  });

  it.each(["/cards", `/cards/${nubankCard.id}?month=2026-11`, "/cards/new", `/cards/${nubankCard.id}/edit`])(
    "keeps a deep link to %s behind the lock screen",
    async (initialUrl) => {
      useLockStore.getState().lock();
      promptResolvesTo(false);
      jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

      await renderRouter(appRoutes, { initialUrl });

      expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
      expect(screen.queryByText("Fatura de novembro")).not.toBeOnTheScreen();
    },
  );

  it.each([
    ["2026-10", "2026-10", "Fatura de outubro"],
    ["outubro", "2026-11", "Fatura de novembro"],
  ])("opens the fatura of month=%s as %s's", async (param, month, title) => {
    const get = mockApi({ "/api/bills": [nubankCard], "/api/months/{month}/faturas/{card_id}": nubankFatura });

    await renderRouter(appRoutes, { initialUrl: `/cards/${nubankCard.id}?month=${param}` });

    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(get).toHaveBeenCalledWith("/api/months/{month}/faturas/{card_id}", {
      params: { path: { month, card_id: nubankCard.id } },
    });
  });
});

describe("calendar day change (SOLM-108)", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-31T23:59:58-03:00") });
    useSelectedMonth.getState().reset();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    useSelectedMonth.getState().reset();
  });

  const monthReads = (getSpy: ReturnType<typeof mockApi>) =>
    getSpy.mock.calls.filter((call: unknown[]) => call[0] === "/api/months/{month}").length;

  it("moves the open app to the new day's month and reads it again when midnight passes", async () => {
    const getSpy = mockApi({ "/api/months/{month}": monthViewFixture });
    await renderRouter(appRoutes, { initialUrl: "/month" });
    expect(await screen.findByLabelText("dezembro de 2026")).toBeOnTheScreen();
    const reads = monthReads(getSpy);

    await act(() => jest.advanceTimersByTimeAsync(3000));

    expect(await screen.findByLabelText("janeiro de 2027")).toBeOnTheScreen();
    expect(monthReads(getSpy)).toBeGreaterThan(reads);
  });

  it("stays on a month the person chose, and on the open tab", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/spending" });
    await act(() => useSelectedMonth.getState().setMonth("2026-10"));

    await act(() => jest.advanceTimersByTimeAsync(3000));

    expect(useSelectedMonth.getState().month).toBe("2026-10");
    expect(router.getPathname()).toBe("/spending");
  });

  it("waits for an open sheet to close", async () => {
    mockApi();
    await renderRouter(appRoutes, { initialUrl: "/month" });
    await act(() => navigation.navigate("/add-transaction"));

    await act(() => jest.advanceTimersByTimeAsync(3000));
    expect(useSelectedMonth.getState().month).toBe("2026-12");

    await act(() => navigation.back());
    expect(useSelectedMonth.getState().month).toBe("2027-01");
  });
});

describe("month screen", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("shows the hero and every card of the month", async () => {
    mockApi({ "/api/months/{month}": monthViewFixture });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(screen.getByLabelText("novembro de 2026")).toBeOnTheScreen();
    expect(await screen.findByText("Saldo hoje")).toBeOnTheScreen();
    for (const title of ["Contas do mês", "Termômetro do mês", "Lançamentos", "Próximos meses"]) {
      expect(await screen.findByText(title)).toBeOnTheScreen();
    }
    expect(screen.queryByText("Sair")).not.toBeOnTheScreen();
  });

  it("keeps the other cards when the forecast fails", async () => {
    mockApi({ "/api/forecast": failure });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(await screen.findByText("Não deu para carregar esta parte.", {}, { timeout: 3000 })).toBeOnTheScreen();
    expect(screen.getAllByText("Tentar de novo")).toHaveLength(1);
    expect(screen.getByText("Saldo hoje")).toBeOnTheScreen();
    expect(screen.getByText("Próximos meses")).toBeOnTheScreen();
  });

  it("picks a month from Próximos meses", async () => {
    mockApi();
    await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByRole("button", { name: /mar 2027/ }));

    expect(await screen.findByLabelText("março de 2027")).toBeOnTheScreen();
    expect(jest.mocked(Haptics).selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("opens Posso comprar isso? from Próximos meses", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByRole("link", { name: "Posso comprar isso?" }));

    expect(router.getPathname()).toBe("/can-i-afford");
    expect(await screen.findByText("Simule uma compra. Nada é lançado.")).toBeOnTheScreen();
  });

  it("keeps a deep link to Posso comprar isso? behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/can-i-afford" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Simular")).not.toBeOnTheScreen();
  });

  it("opens Lançar from the empty month's Lançar agora", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(await screen.findByText("Nenhum lançamento ainda")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Lançar agora"));

    expect(router.getPathname()).toBe("/add-transaction");
  });

  it("opens Contas fixas from Ver todas", async () => {
    mockApi({ "/api/months/{month}": monthViewFixture });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByText("Ver todas"));

    expect(router.getPathname()).toBe("/bills");
  });

  it("moves to the previous and next months", async () => {
    const getSpy = mockApi();

    await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByLabelText("Mês anterior"));
    expect(screen.getByLabelText("outubro de 2026")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Próximo mês"));
    await fireEvent.press(screen.getByLabelText("Próximo mês"));
    expect(screen.getByLabelText("dezembro de 2026")).toBeOnTheScreen();
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-10" } } });
    expect(getSpy).toHaveBeenCalledWith("/api/months/{month}", { params: { path: { month: "2026-12" } } });
  });

  it("opens the settings tab", async () => {
    mockApi();
    await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(tab("Ajustes"));

    expect(await screen.findByRole("button", { name: "Contas fixas" })).toBeOnTheScreen();
  });
});

describe("lançamentos route", () => {
  const faturaDay = { ...transactionsMockFixture[0], id: "tx-23", date: "2026-11-23", note: "Fatura Nubank" };
  const categoryUuid = "0b6f6a1e-3c2d-4e5f-8a9b-1c2d3e4f5a6b";

  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("opens Lançamentos filtered to the red day from the alert", async () => {
    mockApi({ "/api/months/{month}": monthViewFixture, "/api/transactions": [faturaDay, ...transactionsMockFixture] });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByText("Ver o dia ›"));

    expect(router.getPathname()).toBe("/transactions");
    expect(await screen.findByText("Fatura Nubank")).toBeOnTheScreen();
    expect(screen.getByText("Dia 23")).toBeOnTheScreen();
    expect(screen.queryByText("Pão de Açúcar")).not.toBeOnTheScreen();
  });

  it("clears the filter with Tirar filtro and shows the whole month", async () => {
    mockApi({ "/api/transactions": [faturaDay, ...transactionsMockFixture] });
    await renderRouter(appRoutes, { initialUrl: "/transactions?day=2026-11-23" });

    await fireEvent.press(await screen.findByLabelText("Tirar filtro"));

    expect(await screen.findByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.queryByText("Dia 23")).not.toBeOnTheScreen();
  });

  it("opens Lançamentos unfiltered on the same month", async () => {
    const getSpy = mockApi({ "/api/transactions": transactionsMockFixture });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByLabelText("Mês anterior"));
    await fireEvent.press(await screen.findByText("Ver o mês inteiro ›"));

    expect(router.getPathname()).toBe("/transactions");
    expect(await screen.findByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Tirar filtro")).not.toBeOnTheScreen();
    const spy: jest.SpyInstance = getSpy;
    const transactionCalls = spy.mock.calls.filter(([path]) => path === "/api/transactions");
    expect(transactionCalls.at(-1)).toEqual([
      "/api/transactions",
      { params: { query: { month: "2026-10", category_id: undefined } } },
    ]);
  });

  it("says Nada neste dia. on a deep link to a day with no entries", async () => {
    mockApi({ "/api/transactions": transactionsMockFixture });
    await renderRouter(appRoutes, { initialUrl: "/transactions?day=2026-11-04" });

    expect(await screen.findByText("Nada neste dia.")).toBeOnTheScreen();
  });

  it("says so when the category has no entries this month", async () => {
    mockApi();
    await renderRouter(appRoutes, { initialUrl: `/transactions?categoryId=${categoryUuid}` });

    expect(await screen.findByText("Nada nesta categoria em novembro.")).toBeOnTheScreen();
  });

  it.each([
    ["a non-date day", "day=abc"],
    ["a month as the day", "day=2026-11"],
    ["a day that is not on the calendar", "day=2026-02-30"],
    ["a repeated day", "day=2026-11-23&day=2026-11-24"],
    ["a category id that is not a UUID", "categoryId=cat-Mercado"],
    ["a repeated category id", `categoryId=${categoryUuid}&categoryId=${categoryUuid}`],
  ])("ignores %s and lists the whole shared month", async (_case, query) => {
    const getSpy = mockApi({ "/api/transactions": [faturaDay, ...transactionsMockFixture] });
    await renderRouter(appRoutes, { initialUrl: `/transactions?${query}` });

    expect(await screen.findByText("Pão de Açúcar")).toBeOnTheScreen();
    expect(screen.getByText("Fatura Nubank")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Tirar filtro")).not.toBeOnTheScreen();
    const spy: jest.SpyInstance = getSpy;
    const transactionCalls = spy.mock.calls.filter(([path]) => path === "/api/transactions");
    expect(transactionCalls.at(-1)).toEqual([
      "/api/transactions",
      { params: { query: { month: "2026-11", category_id: undefined } } },
    ]);
  });

  it("asks the API for the category of a UUID categoryId", async () => {
    const getSpy = mockApi();
    await renderRouter(appRoutes, { initialUrl: `/transactions?categoryId=${categoryUuid}` });

    await screen.findByText("Nada nesta categoria em novembro.");
    const spy: jest.SpyInstance = getSpy;
    const transactionCalls = spy.mock.calls.filter(([path]) => path === "/api/transactions");
    expect(transactionCalls.at(-1)).toEqual([
      "/api/transactions",
      { params: { query: { month: "2026-11", category_id: categoryUuid } } },
    ]);
  });

  it("keeps a deep link to Lançamentos behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    mockApi({ "/api/transactions": transactionsMockFixture });

    await renderRouter(appRoutes, { initialUrl: "/transactions" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Pão de Açúcar")).not.toBeOnTheScreen();
  });
});

describe("tab bar", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const monthLoads = () => mockApi();

  it("shows the five tabs with the Lançar button in the middle", async () => {
    monthLoads();
    await renderRouter(appRoutes, { initialUrl: "/month" });

    for (const label of ["Mês", "Para onde vai", "Economia", "Ajustes"]) {
      expect(tab(label)).toBeOnTheScreen();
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
    await fireEvent.press(tab("Para onde vai"));

    expect(router.getPathname()).toBe("/spending");
    expect(screen.getByRole("header", { name: "Para onde vai" })).toBeOnTheScreen();
    expect(screen.getAllByLabelText("dezembro de 2026").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("novembro de 2026")).not.toBeOnTheScreen();
  });
});

describe("settings screen", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("opens Contas fixas from Ajustes", async () => {
    const replies: Record<string, unknown> = { "/api/months/{month}": monthView("2026-11"), "/api/auth/me": user };
    jest.spyOn(api, "GET").mockImplementation((path) =>
      Promise.resolve({
        data: replies[path] ?? [],
        error: undefined,
        response: responseOf(200),
      }),
    );
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(screen.getByRole("button", { name: "Contas fixas" }));

    expect(router.getPathname()).toBe("/bills");
    expect(await screen.findByText("Nenhuma conta fixa ainda")).toBeOnTheScreen();
  });

  it("opens Cartões from Ajustes and a card's fatura from there", async () => {
    mockApi({ "/api/bills": [nubankCard], "/api/months/{month}/faturas/{card_id}": nubankFatura });
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(screen.getByRole("button", { name: "Cartões" }));
    expect(router.getPathname()).toBe("/cards");
    await fireEvent.press(await screen.findByRole("button", { name: /^Nubank/ }));

    expect(router.getPathname()).toBe(`/cards/${nubankCard.id}`);
    expect(await screen.findByText("Fatura de novembro")).toBeOnTheScreen();
    expect(screen.getByLabelText("312 reais e 40 centavos")).toBeOnTheScreen();
  });

  it("signs out, clearing the stored session and returning to sign-in", async () => {
    mockApi();
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await signOutFromAjustes();

    expect(jest.mocked(SecureStore).deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("keeps the appearance choice after signing out", async () => {
    mockApi();
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    await renderRouter(appRoutes, { initialUrl: "/settings" });
    await act(() => useAppearanceStore.getState().choose("dark"));

    await signOutFromAjustes();

    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(useAppearanceStore.getState().choice).toBe("dark");
    expect(jest.mocked(SecureStore).setItem).toHaveBeenLastCalledWith("soldi-appearance", "dark", expect.anything());
    expect(jest.mocked(SecureStore).deleteItemAsync).not.toHaveBeenCalledWith("soldi-appearance");
  });

  it("leaves nothing signed-in behind Entrar after signing out", async () => {
    mockApi();
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });
    await fireEvent.press(await screen.findByRole("button", { name: "Minha conta" }));
    await act(() => navigation.push("/(tabs)/settings"));

    await signOutFromAjustes();

    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sign-in");
    expect(navigation.canGoBack()).toBe(false);
  });

  it("signs out locally and returns to sign-in when the server cannot be reached", async () => {
    mockApi();
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await signOutFromAjustes();

    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    expect(jest.mocked(SecureStore).deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(router.getPathname()).toBe("/sign-in");
  });

  it("never shows the previous account's month after another account signs in", async () => {
    const otherUser: Schemas["User"] = {
      ...user,
      id: "7f1c2b8e-0000-4000-8000-000000000002",
      email: "bia@example.com",
    };
    mockApi();
    jest
      .spyOn(api, "POST")
      .mockResolvedValueOnce({ data: undefined, error: undefined, response: responseOf(204) })
      .mockResolvedValueOnce({ data: otherUser, error: undefined, response: responseOf(200) });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });
    expect((await screen.findAllByText(/1\.234,56/)).length).toBeGreaterThan(0);
    mockApi({
      "/api/months/{month}": { ...monthView("2026-11", [today]), balance_today: "50.00", projected_balance: "50.00" },
    });

    await fireEvent.press(tab("Ajustes"));
    await signOutFromAjustes();
    await screen.findByText("Seu mês no verde.");
    const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
    await fireEvent.changeText(emailInput, "bia@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(router.getPathname()).toBe("/month");
    expect(screen.queryByText(/1\.234,56/)).not.toBeOnTheScreen();
    expect((await screen.findAllByText(/R\$\s50,00/)).length).toBeGreaterThan(0);
  });
});

describe("termômetro route", () => {
  afterEach(() => jest.restoreAllMocks());

  it("opens Termômetro from Ajustes with the saved bounds", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(await screen.findByRole("button", { name: /^Faixas e saldo inicial/ }));

    expect(router.getPathname()).toBe("/thermometer");
    expect(await screen.findByRole("button", { name: /^Crítico abaixo de .*400,00/ })).toBeOnTheScreen();
  });

  it("keeps a deep link to Termômetro behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/thermometer" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Crítico abaixo de")).not.toBeOnTheScreen();
  });
});

describe("aparência route", () => {
  beforeEach(() => useAppearanceStore.getState().choose("light"));
  afterEach(() => jest.restoreAllMocks());

  it("applies the tap at once and shows the new choice in Ajustes on the way back", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(await screen.findByRole("button", { name: "Aparência, Claro" }));
    expect(router.getPathname()).toBe("/settings/appearance");
    await fireEvent.press(await screen.findByRole("radio", { name: "Escuro" }));
    expect(jest.mocked(SecureStore).setItem).toHaveBeenLastCalledWith("soldi-appearance", "dark", expect.anything());
    await act(() => navigation.back());

    expect(router.getPathname()).toBe("/settings");
    expect(await screen.findByRole("button", { name: "Aparência, Escuro" })).toBeOnTheScreen();
  });

  it("keeps a deep link to Aparência behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/settings/appearance" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
  });
});

describe("menus em teste route", () => {
  const owner = { ...user, admin: true };
  const switches: Schemas["FeatureSwitch"][] = [{ feature: "cards", state: "off", changed_at: null }];

  beforeEach(() => jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc"));
  afterEach(() => jest.restoreAllMocks());

  it("opens from Ajustes for the owner", async () => {
    mockApi({ "/api/auth/me": owner, "/api/admin/features": switches });
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(await screen.findByRole("button", { name: "Menus em teste, Quem vê cada menu" }));

    expect(router.getPathname()).toBe("/settings/menus");
    expect(await screen.findByRole("radio", { name: "Desligado" })).toBeChecked();
  });

  it("sends anyone else to Mês without an admin request", async () => {
    const get = mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/settings/menus" });

    await waitFor(() => expect(router.getPathname()).toBe("/month"));
    expect(get).not.toHaveBeenCalledWith("/api/admin/features");
  });

  it("sends a signed-out person to Entrar", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    const get = mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/settings/menus" });

    await waitFor(() => expect(router.getPathname()).toBe("/sign-in"));
    expect(get).not.toHaveBeenCalledWith("/api/admin/features");
  });

  it("waits on the skeleton while the session loads", async () => {
    jest.spyOn(api, "GET").mockReturnValue(new Promise(() => undefined));
    const router = await renderRouter(appRoutes, { initialUrl: "/settings/menus" });

    expect(screen.getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(3);
    expect(router.getPathname()).toBe("/settings/menus");
  });

  it("keeps a deep link behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    mockApi({ "/api/auth/me": owner, "/api/admin/features": switches });

    await renderRouter(appRoutes, { initialUrl: "/settings/menus" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
  });
});

describe("minha conta routes", () => {
  beforeEach(() => jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc"));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["Mês", "/month"],
    ["Para onde vai", "/spending"],
    ["Economia", "/savings"],
  ])("opens Minha conta from the avatar on %s and goes back to it", async (_tab, path) => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: path });

    await fireEvent.press(await screen.findByRole("button", { name: "Minha conta" }));

    expect(router.getPathname()).toBe("/account");
    expect(await screen.findByRole("button", { name: "Nome, Ana" })).toBeOnTheScreen();
    await act(() => navigation.back());
    expect(router.getPathname()).toBe(path);
  });

  it("opens Alterar senha from the Senha row", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/account" });

    await fireEvent.press(await screen.findByRole("button", { name: "Senha" }));

    expect(router.getPathname()).toBe("/account/change-password");
    expect(screen.getByLabelText("Senha atual")).toBeOnTheScreen();
  });

  const deleteFromMonth = async () => {
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });
    await fireEvent.press(await screen.findByRole("button", { name: "Minha conta" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Excluir conta" }));
    expect(router.getPathname()).toBe("/account/delete");
    await fireEvent.changeText(screen.getByLabelText("Sua senha"), "my-password");
    await fireEvent.press(screen.getByRole("button", { name: "Excluir conta" }));
    expect(await screen.findByText("Seu mês no verde.")).toBeOnTheScreen();
    return router;
  };

  it("deletes the account from Minha conta and lands on Entrar with nothing signed-in behind it", async () => {
    mockApi();
    jest.spyOn(api, "DELETE").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });

    const router = await deleteFromMonth();

    expect(router.getPathname()).toBe("/sign-in");
    expect(screen.getByText("Conta excluída")).toBeOnTheScreen();
    expect(jest.mocked(SecureStore).deleteItemAsync).toHaveBeenCalledWith("soldi-device-cookie");
    expect(navigation.canGoBack()).toBe(false);
  });

  it("lands on Entrar saying the session expired when it was already gone, without reporting the account deleted", async () => {
    mockApi();
    jest
      .spyOn(api, "DELETE")
      .mockResolvedValue({ data: undefined, error: { detail: "Unauthorized" }, response: responseOf(401) });

    const router = await deleteFromMonth();

    expect(router.getPathname()).toBe("/sign-in");
    expect(screen.getByText("Sua sessão expirou. Entre de novo para excluir a conta.")).toBeOnTheScreen();
    expect(screen.queryByText("Conta excluída")).not.toBeOnTheScreen();
    expect(jest.mocked(SecureStore).deleteItemAsync).not.toHaveBeenCalledWith("soldi-device-cookie");
    expect(navigation.canGoBack()).toBe(false);
  });

  it.each([
    ["/account/change-password", "/account"],
    ["/account/delete", "/account"],
    ["/settings/erase-transactions", "/settings"],
  ] as const)("closes %s back to the screen that opened it, or onto %s from a cold deep link", async (path, parent) => {
    mockApi({ "/api/transactions/count": { count: 3 } });
    const router = await renderRouter(appRoutes, { initialUrl: parent });
    await screen.findByText(/ana@example\.com|Apagar lançamentos/);
    await act(() => navigation.push(path));
    await fireEvent.press(await screen.findByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe(parent);

    await act(() => navigation.replace(path));
    expect(navigation.canGoBack()).toBe(false);
    await fireEvent.press(await screen.findByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe(parent);
  });

  it("opens Apagar lançamentos from Ajustes", async () => {
    mockApi({ "/api/transactions/count": { count: 3 } });
    const router = await renderRouter(appRoutes, { initialUrl: "/settings" });

    await fireEvent.press(await screen.findByRole("button", { name: "Apagar lançamentos" }));

    expect(router.getPathname()).toBe("/settings/erase-transactions");
    expect(await screen.findByText(/^Apaga 3 lançamentos de /)).toBeOnTheScreen();
  });

  it.each(["/account", "/account/change-password", "/account/delete", "/settings/erase-transactions"])(
    "keeps a deep link to %s behind the lock screen",
    async (path) => {
      useLockStore.getState().lock();
      promptResolvesTo(false);
      jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

      await renderRouter(appRoutes, { initialUrl: path });

      expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
      expect(screen.queryByText("ana@example.com")).not.toBeOnTheScreen();
      expect(screen.queryByLabelText("Senha atual")).not.toBeOnTheScreen();
      expect(screen.queryByLabelText("Sua senha")).not.toBeOnTheScreen();
      expect(screen.queryByLabelText("Digite APAGAR para confirmar")).not.toBeOnTheScreen();
    },
  );
});

describe("month screen without a fixed clock", () => {
  afterEach(() => jest.restoreAllMocks());

  it("offers a retry when the month still fails after the automatic retry", async () => {
    mockApi({ "/api/months/{month}": failure });

    await renderRouter(appRoutes, { initialUrl: "/month" });

    expect(await screen.findByText("Não deu para carregar esta parte.", {}, { timeout: 3000 })).toBeOnTheScreen();
    mockApi();
    await fireEvent.press(screen.getByText("Tentar de novo"));
    expect((await screen.findAllByText(/1\.234,56/)).length).toBeGreaterThan(0);
  });
});

describe("bill sheet routes", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const rent: Schemas["Bill"] = {
    id: "bill-rent",
    category_id: "cat-home",
    name: "Aluguel",
    amount: "1500.00",
    due_day: 5,
    active: true,
    variable: false,
  };
  const water: Schemas["BillOfMonth"] = {
    bill_id: "bill-water",
    name: "Água",
    icon: "droplets",
    color: "cat-3",
    amount: "80.00",
    due_date: "2026-11-20",
    paid: false,
    overdue: false,
    lands_on: null,
    is_card: false,
    variable: true,
    adjusted: false,
    skipped: false,
  };
  const monthWithWater = { ...monthView("2026-11", [today]), bills_of_month: [water] };

  it("opens Nova conta fixa as its own route and closes back to Contas fixas", async () => {
    mockApi({ "/api/bills": [rent] });
    const router = await renderRouter(appRoutes, { initialUrl: "/bills" });

    await fireEvent.press(await screen.findByRole("button", { name: "Nova conta fixa" }));

    expect(router.getPathname()).toBe("/bills/new");
    expect(await screen.findByLabelText("Nome")).toHaveDisplayValue("");
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/bills");
  });

  it("opens a bill prefilled by its id and closes back to Contas fixas", async () => {
    mockApi({ "/api/bills": [rent] });
    const router = await renderRouter(appRoutes, { initialUrl: "/bills" });

    await fireEvent.press(await screen.findByLabelText("Editar Aluguel"));

    expect(router.getPathname()).toBe("/bills/bill-rent/edit");
    expect(await screen.findByText("Editar conta fixa")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nome")).toHaveDisplayValue("Aluguel");
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/bills");
  });

  it("edits the month the link asks for, not the one open on Mês", async () => {
    const october = { ...water, bill_id: rent.id, name: rent.name, due_date: "2026-10-05", variable: false };
    mockApi({
      "/api/bills": [rent],
      "/api/months/{month}": { ...monthView("2026-10", [today]), bills_of_month: [october] },
    });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-rent/edit?month=2026-10" });

    expect(await screen.findByText("Só em outubro")).toBeOnTheScreen();
  });

  it("says so when the bill to edit no longer exists", async () => {
    mockApi({ "/api/bills": [rent] });

    await renderRouter(appRoutes, { initialUrl: "/bills/gone/edit" });

    expect(await screen.findByText("Conta não encontrada")).toBeOnTheScreen();
  });

  it("asks a variable bill's amount on its own route from Mês and closes back", async () => {
    mockApi({ "/api/months/{month}": monthWithWater });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByRole("button", { name: "Pagar Água" }));

    expect(router.getPathname()).toBe("/bills/bill-water/pay");
    expect(router.getSearchParams()).toEqual({ id: "bill-water", month: "2026-11" });
    expect(await screen.findByText("Pagar Água")).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 80,00")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/month");
  });

  it("goes to Contas fixas when the bill to pay is not in that month", async () => {
    mockApi({ "/api/months/{month}": monthView("2026-11", [today]) });

    const router = await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/pay?month=2026-11" });

    await waitFor(() => expect(router.getPathname()).toBe("/bills"));
  });

  it("asks another amount for a fixed bill on the same route", async () => {
    mockApi({ "/api/months/{month}": { ...monthWithWater, bills_of_month: [{ ...water, variable: false }] } });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/pay?month=2026-11" });

    expect(await screen.findByText("Pagar Água")).toBeOnTheScreen();
  });

  it("asks this month's own amount on its own route", async () => {
    mockApi({ "/api/months/{month}": monthWithWater });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/month?month=2026-11" });

    expect(await screen.findByText("Água em novembro")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("Água em novembro")).not.toBeOnTheScreen();
  });

  it.each([
    { kind: "paid", row: { ...water, paid: true } },
    { kind: "skipped", row: { ...water, skipped: true } },
  ])("refuses a deep link to this month's amount of a $kind bill", async ({ row }) => {
    mockApi({ "/api/months/{month}": { ...monthWithWater, bills_of_month: [row] } });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/month?month=2026-11" });

    expect(await screen.findByText("Conta não encontrada")).toBeOnTheScreen();
    expect(screen.queryByText("Água em novembro")).not.toBeOnTheScreen();
  });

  it("opens the payment from a reminder of a conta settled since", async () => {
    const settled = { ...water, paid: true, payment_date: "2026-11-20", transaction_id: "tx-water" };
    mockApi({ "/api/months/{month}": { ...monthWithWater, bills_of_month: [settled] } });

    const router = await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/pay?month=2026-11" });

    await waitFor(() => expect(router.getPathname()).toBe("/transaction/tx-water"));
    expect(screen.queryByText("Conta não encontrada")).not.toBeOnTheScreen();
  });

  it("opens the pay sheet of a removed conta", async () => {
    mockApi({ "/api/months/{month}": { ...monthWithWater, bills_of_month: [{ ...water, skipped: true }] } });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/pay?month=2026-11" });

    expect(await screen.findByText("Água · novembro")).toBeOnTheScreen();
    expect(screen.getByText("Fora do saldo de novembro.")).toBeOnTheScreen();
  });

  it.each([
    ["/bills/new", "Nova conta fixa"],
    ["/bills/bill-rent/edit", "Editar conta fixa"],
    ["/bills/bill-water/pay?month=2026-11", "Pagar Água"],
    ["/bills/bill-water/month?month=2026-11", "Água em novembro"],
    ["/cofrinhos/new", "Novo cofrinho"],
    ["/cofrinhos/cof-Viagem/save", "Guardar em Viagem"],
    ["/cofrinhos/cof-Viagem/withdraw", "Resgatar de Viagem"],
    ["/reminders-prompt", "Quer um lembrete na véspera?"],
  ])("keeps a deep link to %s behind the lock screen", async (initialUrl, sheetTitle) => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText(sheetTitle)).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Fechar" })).not.toBeOnTheScreen();
  });

  it.each([
    ["/add-transaction", "Salvar"],
    ["/bills/new", "Nova conta fixa"],
    ["/bills/bill-rent/edit", "Editar conta fixa"],
    ["/bills/bill-water/pay?month=2026-11", "Pagar Água"],
    ["/cofrinhos/new", "Novo cofrinho"],
    ["/cofrinhos/cof-Viagem/save", "Guardar em Viagem"],
    ["/cofrinhos/cof-Viagem/withdraw", "Resgatar de Viagem"],
  ])("covers the %s form sheet too when the app leaves the foreground", async (initialUrl, sheetText) => {
    const changeAppState: ((status: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      changeAppState.push(listener);
      return { remove: jest.fn() };
    });
    mockApi({ "/api/bills": [rent], "/api/months/{month}": monthWithWater });
    await renderRouter(appRoutes, { initialUrl });
    expect(await screen.findByText(sheetText)).toBeOnTheScreen();

    await act(async () => {
      for (const listener of changeAppState) listener("inactive");
    });

    // The root cover sits under a native form sheet, so the sheet screen carries its own.
    expect(screen.getAllByTestId("privacy-cover")).toHaveLength(2);
  });

  it("opens a cofrinho's history from its card on Economia", async () => {
    mockApi({ "/api/cofrinhos/{category_id}/movements": [savingsEntriesFixture.deposit] });
    const router = await renderRouter(appRoutes, { initialUrl: "/savings" });

    await fireEvent.press(await screen.findByRole("link", { name: "Movimentos de Viagem" }));

    expect(await screen.findByText(/^09\/11/)).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/cofrinhos/cof-Viagem/movements");
  });

  it("keeps a deep link to a cofrinho's history behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    const getSpy = mockApi({ "/api/cofrinhos/{category_id}/movements": [savingsEntriesFixture.deposit] });

    await renderRouter(appRoutes, { initialUrl: "/cofrinhos/cof-Viagem/movements" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText(/^09\/11/)).not.toBeOnTheScreen();
    expect(getSpy).not.toHaveBeenCalledWith("/api/cofrinhos/{category_id}/movements", expect.anything());
  });

  it("closes a cold deep link to a cofrinho sheet onto Economia", async () => {
    mockApi();
    const router = await renderRouter(appRoutes, { initialUrl: "/cofrinhos/cof-Viagem/save" });

    expect(await screen.findByText("Guardar em Viagem")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));

    expect(router.getPathname()).toBe("/savings");
  });
});

describe("lançar flow", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const market: Schemas["Category"] = {
    id: "cat-market",
    name: "Mercado",
    kind: "daily",
    color: "cat-2",
    icon: "shopping-cart",
    is_card_group: false,
    is_savings: false,
  };

  it("saves a lançamento from the tab bar [+] and lands on Mês again", async () => {
    mockApi({ "/api/categories": [market] });
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: { id: "new" }, error: undefined, response: responseOf(201) });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(screen.getByRole("button", { name: "Lançar" }));
    expect(router.getPathname()).toBe("/add-transaction");
    expect(await screen.findByRole("button", { name: "Fechar" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("5"));
    await fireEvent.press(await screen.findByText("Mercado"));
    await fireEvent.press(screen.getByText("Salvar"));

    expect(post).toHaveBeenCalledWith(
      "/api/transactions",
      expect.objectContaining({
        body: expect.objectContaining({ amount: "0.05", category_id: "cat-market", kind: "daily", date: "2026-11-15" }),
      }),
    );
    expect(router.getPathname()).toBe("/month");
  });
});

describe("bill sheet routes without a fixed clock", () => {
  afterEach(() => jest.restoreAllMocks());

  const rent: Schemas["Bill"] = {
    id: "bill-rent",
    category_id: "cat-home",
    name: "Aluguel",
    amount: "1500.00",
    due_day: 5,
    active: true,
    variable: false,
  };

  it("offers a retry when the bill to edit still fails after the automatic retry", async () => {
    mockApi({ "/api/bills": failure });

    await renderRouter(appRoutes, { initialUrl: "/bills/bill-rent/edit" });

    expect(await screen.findByText("Não deu para carregar", {}, { timeout: 3000 })).toBeOnTheScreen();
    mockApi({ "/api/bills": [rent] });
    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("Editar conta fixa")).toBeOnTheScreen();
  });

  it("offers a retry when the month of the bill to pay still fails after the automatic retry", async () => {
    mockApi({ "/api/months/{month}": failure });

    const router = await renderRouter(appRoutes, { initialUrl: "/bills/bill-water/pay?month=2026-11" });

    expect(await screen.findByText("Não deu para carregar", {}, { timeout: 3000 })).toBeOnTheScreen();
    mockApi();
    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(router.getPathname()).toBe("/bills"));
  });
});

describe("editar lançamento route", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("opens a row from Mês prefilled in its own sheet and closes back to Mês", async () => {
    mockApi({ "/api/transactions": transactionsMockFixture });
    const router = await renderRouter(appRoutes, { initialUrl: "/month" });

    await fireEvent.press(await screen.findByText("Pão de Açúcar"));

    expect(router.getPathname()).toBe("/transaction/tx-12");
    expect(router.getSearchParams()).toEqual({ id: "tx-12", month: "2026-11" });
    expect(await screen.findByText("Editar lançamento")).toBeOnTheScreen();
    expect(screen.getByLabelText("Observação")).toHaveDisplayValue("Pão de Açúcar");
    await fireEvent.press(screen.getByRole("button", { name: "Fechar" }));
    expect(router.getPathname()).toBe("/month");
  });

  it("opens a row from Lançamentos too", async () => {
    mockApi({ "/api/transactions": transactionsMockFixture });
    const router = await renderRouter(appRoutes, { initialUrl: "/transactions" });

    await fireEvent.press(await screen.findByText("Cinema"));

    expect(router.getPathname()).toBe("/transaction/tx-10");
    expect(await screen.findByText("Editar lançamento")).toBeOnTheScreen();
  });

  it.each(["/transaction/tx-12?month=2026-1", "/transaction/tx-12?month=nov", "/transaction/tx-12"])(
    "says %s is not found without asking the server",
    async (url) => {
      const getSpy = mockApi({ "/api/transactions": transactionsMockFixture });

      await renderRouter(appRoutes, { initialUrl: url });

      expect(await screen.findByText("Lançamento não encontrado")).toBeOnTheScreen();
      expect(getSpy).not.toHaveBeenCalledWith("/api/transactions", expect.anything());
    },
  );

  it("keeps a deep link to Editar lançamento behind the lock screen", async () => {
    useLockStore.getState().lock();
    promptResolvesTo(false);
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    await renderRouter(appRoutes, { initialUrl: "/transaction/tx-12?month=2026-11" });

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    expect(screen.queryByText("Editar lançamento")).not.toBeOnTheScreen();
  });
});
