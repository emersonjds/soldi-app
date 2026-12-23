import { act, renderHook } from "@testing-library/react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { AppState, type AppStateStatus } from "react-native";

import { RELOCK_AFTER_MS, useLockStore } from "@/entities/session/lock";

import { unlockWithBiometrics, useRelockOnResume } from "./model";

jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const mockedAuthentication = jest.mocked(LocalAuthentication);

const { SecurityLevel } = LocalAuthentication;

describe("unlockWithBiometrics", () => {
  beforeEach(() => mockedAuthentication.getEnrolledLevelAsync.mockResolvedValue(SecurityLevel.BIOMETRIC_STRONG));
  afterEach(() => jest.clearAllMocks());

  it("unlocks when the biometric check succeeds", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: true });

    await expect(unlockWithBiometrics()).resolves.toBe("unlocked");
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ promptMessage: "Desbloquear o Soldi" }),
    );
  });

  it("keeps the gate closed when the biometric check fails", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe("refused");
  });

  it("reports an interruption when the system or the app cancelled the check", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValueOnce({ success: false, error: "system_cancel" });
    mockedAuthentication.authenticateAsync.mockResolvedValueOnce({ success: false, error: "app_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe("interrupted");
    await expect(unlockWithBiometrics()).resolves.toBe("interrupted");
  });

  it("asks for the device passcode when Face ID is denied to the app or nothing but a passcode is set", async () => {
    mockedAuthentication.getEnrolledLevelAsync.mockResolvedValue(SecurityLevel.SECRET);
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe("refused");
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ disableDeviceFallback: false }),
    );
  });

  it("keeps the gate closed when authentication is not available", async () => {
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "not_available" });

    await expect(unlockWithBiometrics()).resolves.toBe("refused");
  });

  it("skips the gate only when the device has no screen lock at all", async () => {
    mockedAuthentication.getEnrolledLevelAsync.mockResolvedValue(SecurityLevel.NONE);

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
