import { act, renderHook } from "@testing-library/react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { AppState, type AppStateStatus } from "react-native";

import { RELOCK_AFTER_MS, useLockStore } from "@/entities/session/lock";

import { unlockWithBiometrics, useRelockOnResume } from "./model";

jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const mockedAuthentication = jest.mocked(LocalAuthentication);

describe("unlockWithBiometrics", () => {
  afterEach(() => jest.clearAllMocks());

  it("unlocks when the biometric check succeeds", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(true);
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: true });

    await expect(unlockWithBiometrics()).resolves.toBe("unlocked");
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ promptMessage: "Desbloquear o Soldi" }),
    );
  });

  it("keeps the gate closed when the biometric check fails", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(true);
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe("refused");
  });

  it("reports an interruption when the system or the app cancelled the check", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(true);
    mockedAuthentication.authenticateAsync.mockResolvedValueOnce({ success: false, error: "system_cancel" });
    mockedAuthentication.authenticateAsync.mockResolvedValueOnce({ success: false, error: "app_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe("interrupted");
    await expect(unlockWithBiometrics()).resolves.toBe("interrupted");
  });

  it("skips the gate when the device has no biometric hardware", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(false);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(false);

    await expect(unlockWithBiometrics()).resolves.toBe("unlocked");
    expect(mockedAuthentication.authenticateAsync).not.toHaveBeenCalled();
  });

  it("skips the gate when no biometrics are enrolled", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(false);

    await expect(unlockWithBiometrics()).resolves.toBe("unlocked");
    expect(mockedAuthentication.authenticateAsync).not.toHaveBeenCalled();
  });
});

describe("useRelockOnResume", () => {
  const backgroundedAt = 1_000_000;
  let changeAppState: (status: AppStateStatus) => void = () => undefined;
  const removeListener = jest.fn();

  beforeEach(() => {
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      changeAppState = listener;
      return { remove: removeListener };
    });
    useLockStore.setState({ locked: false, backgroundedAt: null });
  });
  afterEach(() => jest.restoreAllMocks());

  const resumeAfter = async (elapsedMs: number) => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(backgroundedAt);
    await renderHook(() => useRelockOnResume());
    await act(async () => changeAppState("background"));
    clock.mockReturnValue(backgroundedAt + elapsedMs);
    await act(async () => changeAppState("active"));
  };

  it("locks when the app comes back after five minutes or more in the background", async () => {
    await resumeAfter(RELOCK_AFTER_MS);

    expect(useLockStore.getState().locked).toBe(true);
    expect(useLockStore.getState().backgroundedAt).toBeNull();
  });

  it("stays unlocked when the app comes back within five minutes", async () => {
    await resumeAfter(RELOCK_AFTER_MS - 1);

    expect(useLockStore.getState().locked).toBe(false);
    expect(useLockStore.getState().backgroundedAt).toBeNull();
  });

  it("ignores the inactive state, so the Face ID prompt never relocks the app", async () => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(backgroundedAt);
    await renderHook(() => useRelockOnResume());

    await act(async () => changeAppState("inactive"));
    expect(useLockStore.getState().backgroundedAt).toBeNull();
    clock.mockReturnValue(backgroundedAt + RELOCK_AFTER_MS * 2);
    await act(async () => changeAppState("active"));

    expect(useLockStore.getState().locked).toBe(false);
  });

  it("does not record a background while already locked, so an Android prompt cannot relock after success", async () => {
    useLockStore.setState({ locked: true });
    const clock = jest.spyOn(Date, "now").mockReturnValue(backgroundedAt);
    await renderHook(() => useRelockOnResume());

    await act(async () => changeAppState("background"));
    useLockStore.getState().unlock();
    clock.mockReturnValue(backgroundedAt + RELOCK_AFTER_MS * 2);
    await act(async () => changeAppState("active"));

    expect(useLockStore.getState().locked).toBe(false);
  });

  it("stops listening when unmounted", async () => {
    const { unmount } = await renderHook(() => useRelockOnResume());

    await unmount();

    expect(removeListener).toHaveBeenCalled();
  });
});
