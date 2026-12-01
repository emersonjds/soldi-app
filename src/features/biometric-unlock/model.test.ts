import * as LocalAuthentication from "expo-local-authentication";

import { unlockWithBiometrics } from "./model";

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
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: true, authenticationType: 1 });

    await expect(unlockWithBiometrics()).resolves.toBe(true);
    expect(mockedAuthentication.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ promptMessage: "Desbloquear o Soldi" }),
    );
  });

  it("keeps the gate closed when the biometric check fails", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(true);
    mockedAuthentication.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    await expect(unlockWithBiometrics()).resolves.toBe(false);
  });

  it("skips the gate when the device has no biometric hardware", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(false);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(false);

    await expect(unlockWithBiometrics()).resolves.toBe(true);
    expect(mockedAuthentication.authenticateAsync).not.toHaveBeenCalled();
  });

  it("skips the gate when no biometrics are enrolled", async () => {
    mockedAuthentication.hasHardwareAsync.mockResolvedValue(true);
    mockedAuthentication.isEnrolledAsync.mockResolvedValue(false);

    await expect(unlockWithBiometrics()).resolves.toBe(true);
    expect(mockedAuthentication.authenticateAsync).not.toHaveBeenCalled();
  });
});
