import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { AppState, type AppStateStatus } from "react-native";

import { useSession } from "@/entities/session/model";
import { api, dataOrThrow } from "@/shared/api/client";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

import { AppProviders } from "./app-providers";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => true } }));
jest.mock("expo-notifications", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockUseFonts = jest.fn((_fonts: Record<string, number>): [boolean, Error | null] => [true, null]);
jest.mock("@expo-google-fonts/inter", () => ({
  useFonts: (fonts: Record<string, number>) => mockUseFonts(fonts),
  Inter_400Regular: 1,
  Inter_500Medium: 2,
  Inter_600SemiBold: 3,
  Inter_700Bold: 4,
}));

let appQueryClient: QueryClient;

const Settings = () => {
  appQueryClient = useQueryClient();
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => dataOrThrow(await api.GET("/api/settings")),
    retry: false,
  });
  return <Text>{settings.isError ? "Erro" : settings.data?.opening_balance}</Text>;
};

const SignedInName = () => <Text>{useSession().data?.name}</Text>;

const pathOf = (input: RequestInfo | URL) => new URL(new Request(input).url).pathname;

describe("AppProviders", () => {
  afterEach(() => jest.restoreAllMocks());

  it("forgets the money data and opens sign-in once, without an error, when the server ends the session", async () => {
    const stored = new Map([["soldi-session-cookie", "soldi_session=abc"]]);
    jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => stored.get(key) ?? null);
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (key) => void stored.delete(key));
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ opening_balance: "1200.00" }))
      .mockImplementation(async () => Response.json({}, { status: 401 }));
    await render(
      <AppProviders>
        <Settings />
      </AppProviders>,
    );
    expect(await screen.findByText("1200.00")).toBeOnTheScreen();

    await act(() => appQueryClient.refetchQueries({ queryKey: ["settings"] }));

    expect(appQueryClient.getQueryData(["settings"])).toBeUndefined();
    expect(screen.queryByText("Erro")).not.toBeOnTheScreen();
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
    expect(request).toHaveBeenCalledTimes(2);
  });

  describe("when the app comes back", () => {
    let changeAppState: (status: AppStateStatus) => void = () => undefined;
    const removeListener = jest.fn();

    const openApp = async () => {
      jest.mocked(router.replace).mockClear();
      jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
        changeAppState = listener;
        return { remove: removeListener };
      });
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue("soldi_session=abc");
      const request = jest
        .spyOn(globalThis, "fetch")
        .mockImplementation(async (input) =>
          Response.json(pathOf(input) === "/api/auth/me" ? { name: "Ana" } : { opening_balance: "1200.00" }),
        );
      const { unmount } = await render(
        <AppProviders>
          <SignedInName />
          <Settings />
        </AppProviders>,
      );
      await screen.findByText("Ana");
      await screen.findByText("1200.00");
      request.mockClear();
      return { request, unmount };
    };

    it("reads only the session again, on the way in and not on the way out", async () => {
      const { request } = await openApp();

      await act(async () => changeAppState("background"));
      expect(request).not.toHaveBeenCalled();

      request.mockImplementation(async () => Response.json({ name: "Ana Paula" }));
      await act(async () => changeAppState("active"));

      expect(await screen.findByText("Ana Paula")).toBeOnTheScreen();
      expect(request.mock.calls.map(([input]) => pathOf(input))).toEqual(["/api/auth/me"]);
    });

    it("keeps the person signed in, without a toast, when that read fails", async () => {
      const { request } = await openApp();
      request.mockRejectedValue(new TypeError("Network request failed"));

      await act(async () => changeAppState("active"));

      await waitFor(() => expect(appQueryClient.getQueryState(["session"])?.status).toBe("error"));
      expect(screen.getByText("Ana")).toBeOnTheScreen();
      expect(router.replace).not.toHaveBeenCalled();
      expect(useToastStore.getState().toast).toBeNull();
    });

    it("stops listening when unmounted", async () => {
      const { unmount } = await openApp();

      await unmount();

      expect(removeListener).toHaveBeenCalled();
    });
  });

  it("waits for the Inter weights before rendering", async () => {
    mockUseFonts.mockReturnValueOnce([false, null]);
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.queryByText("Mês")).not.toBeOnTheScreen();
    expect(Object.keys(mockUseFonts.mock.calls[0][0])).toEqual([
      "Inter_400Regular",
      "Inter_500Medium",
      "Inter_600SemiBold",
      "Inter_700Bold",
    ]);
  });

  it("falls back to the system font when Inter fails to load", async () => {
    mockUseFonts.mockReturnValueOnce([false, new Error("font missing")]);
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });

  it("renders content inside the providers", async () => {
    await render(
      <AppProviders>
        <Text>Mês</Text>
      </AppProviders>,
    );
    expect(screen.getByText("Mês")).toBeOnTheScreen();
  });
});
