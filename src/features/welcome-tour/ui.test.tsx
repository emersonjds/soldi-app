import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { BackHandler } from "react-native";

import { api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { WelcomeTour } from "./ui";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) } }));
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
  admin: false,
  features: [],
};

const renderTour = async ({ replay = false, tourSeen = !replay }: { replay?: boolean; tourSeen?: boolean } = {}) => {
  const queryClient = createTestQueryClient();
  const session = { ...user, tour_seen: tourSeen };
  queryClient.setQueryData(["session"], session);
  jest.mocked(SecureStore).getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
  jest.spyOn(api, "GET").mockResolvedValue({ data: session, error: undefined, response: new Response() });
  await render(<WelcomeTour replay={replay} />, { wrapper: createWrapper(queryClient) });
  return userEvent.setup();
};

const answerTourSeen = (status = 204) =>
  jest.spyOn(api, "POST").mockResolvedValue({
    data: undefined,
    error: status === 204 ? undefined : { detail: "Boom" },
    response: new Response(null, { status }),
  });

describe("WelcomeTour", () => {
  afterEach(() => jest.restoreAllMocks());

  it("pages through the four cards and records the first run before opening Mês", async () => {
    const post = answerTourSeen();
    const session = await renderTour();

    expect(screen.getByText("Lance o que entra. O saldo de cada dia se atualiza sozinho.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Página 1 de 4")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByLabelText("Página 2 de 4")).toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Próximo" }));
    await session.press(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByLabelText("Página 4 de 4")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Próximo" })).not.toBeOnTheScreen();
    await session.press(screen.getByRole("button", { name: "Começar" }));

    expect(post).toHaveBeenCalledWith("/api/me/tour-seen");
    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
  });

  it("follows a swipe with the page dots", async () => {
    await renderTour();

    await fireEvent(screen.getByTestId("tour-pages"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: 750 * 2, y: 0 }, layoutMeasurement: { width: 750, height: 1334 } },
    });

    expect(screen.getByLabelText("Página 3 de 4")).toBeOnTheScreen();
  });

  it("still opens Mês when recording the first run fails, and says the tour may come back", async () => {
    answerTourSeen(500);
    const session = await renderTour();

    await session.press(screen.getByRole("button", { name: "Pular" }));

    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
    expect(useToastStore.getState().toast).toEqual({
      message: "Não foi possível salvar. O tour pode aparecer de novo.",
      tone: "error",
    });
  });

  it("records a first run opened without replay even when the session already reads it seen", async () => {
    const post = answerTourSeen();
    const session = await renderTour({ tourSeen: true });

    await session.press(screen.getByRole("button", { name: "Pular" }));

    expect(post).toHaveBeenCalledWith("/api/me/tour-seen");
    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("goes back where it was opened from on a replay, without recording it again", async () => {
    const post = jest.spyOn(api, "POST");
    const session = await renderTour({ replay: true, tourSeen: false });

    await session.press(screen.getByRole("button", { name: "Pular" }));

    expect(router.back).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("opens Mês on a replay with nothing to go back to", async () => {
    jest.mocked(router.canGoBack).mockReturnValue(false);
    const session = await renderTour({ replay: true });

    await session.press(screen.getByRole("button", { name: "Pular" }));

    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
  });

  it("ignores Android back on the first run", async () => {
    const backListeners: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, listener) => {
      backListeners.push(listener);
      return { remove: jest.fn() };
    });
    await renderTour();

    let handled: boolean | null | undefined;
    await act(async () => {
      handled = backListeners.at(-1)?.({ type: "hardwareBackPress", timeStamp: 0 });
    });

    expect(handled).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });
});
