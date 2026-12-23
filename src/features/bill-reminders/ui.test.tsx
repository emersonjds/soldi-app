import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";

import { createWrapper } from "@/shared/testing/providers";

import { RemindersPrompt, RemindersSettings } from "./ui";

const mockStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
}));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: "granted" })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: "granted" })),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => "notification-id"),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  PermissionStatus: { DENIED: "denied", GRANTED: "granted", UNDETERMINED: "undetermined" },
}));

const notifications = jest.mocked(Notifications);
const storedPrefs = () => JSON.parse(mockStore.get("soldi-reminder-prefs") ?? "{}");

beforeEach(() => mockStore.clear());

describe("RemindersPrompt", () => {
  it("creates no channel until Ativar lembretes, then turns reminders on and closes", async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(<RemindersPrompt onClose={onClose} />, { wrapper: createWrapper() });

    expect(screen.getByText("Quer um lembrete na véspera?")).toBeOnTheScreen();
    expect(
      screen.getByText("Avisamos às 9h do dia anterior ao vencimento. Nada sai do seu celular."),
    ).toBeOnTheScreen();
    expect(notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Ativar lembretes" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(notifications.setNotificationChannelAsync).toHaveBeenCalled();
    expect(notifications.requestPermissionsAsync).toHaveBeenCalled();
    expect(storedPrefs().enabled).toBe(true);
  });

  it("closes on Agora não without asking for anything", async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(<RemindersPrompt onClose={onClose} />, { wrapper: createWrapper() });

    await user.press(screen.getByRole("button", { name: "Agora não" }));

    expect(onClose).toHaveBeenCalled();
    expect(notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("RemindersSettings", () => {
  it("turning the switch off cancels every scheduled reminder", async () => {
    mockStore.set("soldi-reminder-prefs", JSON.stringify({ enabled: true }));
    const user = userEvent.setup();
    await render(<RemindersSettings />, { wrapper: createWrapper() });

    await user.press(await screen.findByRole("switch", { name: "Lembrar contas a vencer" }));

    await waitFor(() => expect(notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled());
    expect(storedPrefs().enabled).toBe(false);
  });

  it("turning the switch on creates the channel, then asks for the permission", async () => {
    const user = userEvent.setup();
    await render(<RemindersSettings />, { wrapper: createWrapper() });

    await user.press(await screen.findByRole("switch", { name: "Lembrar contas a vencer" }));

    await waitFor(() => expect(storedPrefs().enabled).toBe(true));
    const [channelOrder] = notifications.setNotificationChannelAsync.mock.invocationCallOrder;
    expect(channelOrder).toBeLessThan(notifications.requestPermissionsAsync.mock.invocationCallOrder[0]);
  });

  it("saves the timing chosen in the chips", async () => {
    mockStore.set("soldi-reminder-prefs", JSON.stringify({ enabled: true }));
    const user = userEvent.setup();
    await render(<RemindersSettings />, { wrapper: createWrapper() });

    expect(await screen.findByRole("button", { name: "Na véspera" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "No dia" }));

    await waitFor(() => expect(storedPrefs().timing).toBe("due-day"));
  });

  it("shows the switch off while the OS permission is still undetermined", async () => {
    mockStore.set("soldi-reminder-prefs", JSON.stringify({ enabled: true }));
    notifications.getPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      status: Notifications.PermissionStatus.UNDETERMINED,
      canAskAgain: true,
      expires: "never",
    });
    await render(<RemindersSettings />, { wrapper: createWrapper() });

    expect(await screen.findByRole("switch", { name: "Lembrar contas a vencer" })).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "No dia" })).toBeNull();
  });

  it("points to the phone settings when the OS permission was denied", async () => {
    notifications.getPermissionsAsync.mockResolvedValue({
      granted: false,
      status: Notifications.PermissionStatus.DENIED,
      canAskAgain: false,
      expires: "never",
    });
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    const user = userEvent.setup();
    await render(<RemindersSettings />, { wrapper: createWrapper() });

    expect(await screen.findByText("Ative as notificações do Soldi nas configurações do celular")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Abrir configurações" }));

    expect(openSettings).toHaveBeenCalled();
  });
});
