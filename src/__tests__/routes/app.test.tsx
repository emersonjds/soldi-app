import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";

import { api, type Schemas } from "@/shared/api/client";

import RootLayout from "@/app/_layout";
import SignInScreen from "@/app/(auth)/sign-in";
import TabsLayout from "@/app/(tabs)/_layout";
import MonthScreen from "@/app/(tabs)/month";
import SettingsScreen from "@/app/(tabs)/settings";
import Index from "@/app/index";

jest.mock("@/global.css", () => ({}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: true,
};

const appRoutes = {
  _layout: RootLayout,
  index: Index,
  "(auth)/sign-in": SignInScreen,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/month": MonthScreen,
  "(tabs)/settings": SettingsScreen,
};

describe("sign-in route", () => {
  afterEach(() => jest.restoreAllMocks());

  it("opens the month screen after a successful sign-in", async () => {
    jest.mocked(SecureStore).getItemAsync.mockResolvedValue(null);
    jest.spyOn(api, "POST").mockResolvedValue({ data: user, error: undefined, response: new Response(null, { status: 200 }) });
    jest.spyOn(api, "GET").mockResolvedValue({ data: undefined, error: { detail: "x" }, response: new Response(null, { status: 500 }) });
    const router = await renderRouter(appRoutes, { initialUrl: "/sign-in" });

    expect(screen.getByText("Entre para ver seu termômetro do mês")).toBeOnTheScreen();
    const [emailInput, passwordInput] = screen.getAllByDisplayValue("");
    await fireEvent.changeText(emailInput, "ana@example.com");
    await fireEvent.changeText(passwordInput, "secret");
    await fireEvent.press(screen.getByText("Entrar"));

    expect(router.getPathname()).toBe("/month");
  });
});
