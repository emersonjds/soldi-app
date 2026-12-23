import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { AppState, type AppStateStatus } from "react-native";

import { useLockStore } from "@/entities/session/lock";
import { api } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { BiometricLockScreen } from "./ui";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => false } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const mockedAuthentication = jest.mocked(LocalAuthentication);

const renderLockScreen = () => render(<BiometricLockScreen />, { wrapper: createWrapper() });

describe("BiometricLockScreen", () => {
  beforeEach(() => {
    useLockStore.setState({ locked: true });
    mockedAuthentication.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG);
  });
  afterEach(() => jest.restoreAllMocks());

  describe("coming back to the foreground", () => {
    let changeAppState: (status: AppStateStatus) => void = () => undefined;

    beforeEach(() => {
      jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
        changeAppState = listener;
        return { remove: jest.fn() };
      });
    });

    it("prompts again when the system cancelled the prompt", async () => {
      mockedAuthentication.authenticateAsync
        .mockResolvedValueOnce({ success: false, error: "system_cancel" })
        .mockResolvedValueOnce({ success: true });
      await renderLockScreen();
      await waitFor(() => expect(screen.getByRole("button", { name: "Desbloquear" })).toBeEnabled());

      await act(async () => changeAppState("active"));

      await waitFor(() => expect(useLockStore.getState().locked).toBe(false));
      expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledTimes(2);
    });

    it("waits for a tap when the person cancelled the prompt", async () => {
      mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });
      await renderLockScreen();
      await waitFor(() => expect(screen.getByRole("button", { name: "Desbloquear" })).toBeEnabled());

      await act(async () => changeAppState("active"));

      expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledTimes(1);
      expect(useLockStore.getState().locked).toBe(true);
    });
  });

  it("unlocks when the prompt shown on open succeeds", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: true });

    await renderLockScreen();

    await waitFor(() => expect(useLockStore.getState().locked).toBe(false));
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it("stays locked with both actions when the prompt fails", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    await renderLockScreen();

    expect(await screen.findByText("O Soldi está bloqueado")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole("button", { name: "Desbloquear" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Entrar com senha" })).toBeOnTheScreen();
    expect(useLockStore.getState().locked).toBe(true);
  });

  it("treats an error from the prompt as a failed attempt", async () => {
    mockedAuthentication.authenticateAsync.mockRejectedValue(new Error("not available"));

    await renderLockScreen();

    await waitFor(() => expect(screen.getByRole("button", { name: "Desbloquear" })).toBeEnabled());
    expect(useLockStore.getState().locked).toBe(true);
  });

  it("offers a retry and the password when the device cannot say how it is protected", async () => {
    mockedAuthentication.getEnrolledLevelAsync.mockRejectedValueOnce(new Error("not available"));
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: true });
    await renderLockScreen();
    await waitFor(() => expect(screen.getByRole("button", { name: "Desbloquear" })).toBeEnabled());
    expect(useLockStore.getState().locked).toBe(true);
    expect(screen.getByRole("button", { name: "Entrar com senha" })).toBeEnabled();

    await fireEvent.press(screen.getByRole("button", { name: "Desbloquear" }));

    await waitFor(() => expect(useLockStore.getState().locked).toBe(false));
  });

  it("disables unlock while the prompt is open", async () => {
    mockedAuthentication.authenticateAsync.mockReturnValue(new Promise(() => undefined));

    await renderLockScreen();

    expect(screen.getByRole("button", { name: "Desbloquear" })).toBeDisabled();
  });

  it("prompts again when the user taps unlock", async () => {
    mockedAuthentication.authenticateAsync
      .mockResolvedValueOnce({ success: false, error: "user_cancel" })
      .mockResolvedValueOnce({ success: true });
    await renderLockScreen();
    const unlockButton = screen.getByRole("button", { name: "Desbloquear" });
    await waitFor(() => expect(unlockButton).toBeEnabled());

    await fireEvent.press(unlockButton);

    await waitFor(() => expect(useLockStore.getState().locked).toBe(false));
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledTimes(2);
  });

  it("draws unlock filled and the password fallback outlined, both 48 pt tall", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });
    await renderLockScreen();

    const unlock = await screen.findByRole("button", { name: "Desbloquear" });
    const fallback = screen.getByRole("button", { name: "Entrar com senha" });
    expect(unlock).toHaveProp("className", expect.stringContaining("bg-primary"));
    expect(fallback).toHaveProp("className", expect.stringContaining("border-input"));
    for (const button of [unlock, fallback]) expect(button).toHaveProp("className", expect.stringContaining("h-12"));
  });

  it("signs out to the password screen from the lock", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: undefined, response: new Response(null, { status: 204 }) });
    await renderLockScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Entrar com senha" }));

    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-out");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in"));
  });
});
