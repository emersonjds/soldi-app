import { renderHook } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";

import { createWrapper } from "@/shared/testing/providers";

import { offerReminders, useOpenTappedReminder } from "./model";

const mockStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
// Only the fields the tap handler reads.
let mockResponse: {
  actionIdentifier: string;
  notification: { request: { content: { data: { url: string } } } };
} | null = null;

jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "default",
  useLastNotificationResponse: () => mockResponse,
  clearLastNotificationResponse: jest.fn(() => {
    mockResponse = null;
  }),
}));

const push = jest.mocked(router.push);
const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(() => {
  mockStore.clear();
  mockResponse = null;
  jest.useFakeTimers({ now: new Date("2026-12-01T12:00:00-03:00"), doNotFake: ["nextTick", "setImmediate"] });
});
afterEach(() => jest.useRealTimers());

describe("offerReminders", () => {
  it("is not shown at launch: mounting the app with no tapped reminder opens nothing", async () => {
    await renderHook(() => useOpenTappedReminder(), { wrapper: createWrapper() });

    expect(push).not.toHaveBeenCalled();
  });

  it("is shown after the first bill save", async () => {
    await offerReminders();

    expect(push).toHaveBeenCalledWith("/reminders-prompt");
  });

  it("is not shown again within 30 days after Agora não", async () => {
    await offerReminders();
    jest.setSystemTime(Date.now() + 29 * DAY_MS);
    await offerReminders();

    expect(push).toHaveBeenCalledTimes(1);
  });

  it("is shown once more after 30 days, and never a third time", async () => {
    await offerReminders();
    jest.setSystemTime(Date.now() + 30 * DAY_MS);
    await offerReminders();
    jest.setSystemTime(Date.now() + 90 * DAY_MS);
    await offerReminders();

    expect(push).toHaveBeenCalledTimes(2);
  });

  it("is skipped when reminders are already on", async () => {
    mockStore.set("soldi-reminder-prefs", JSON.stringify({ enabled: true }));

    await offerReminders();

    expect(push).not.toHaveBeenCalled();
  });
});

describe("useOpenTappedReminder", () => {
  it("opens the route the tapped reminder carries", async () => {
    mockResponse = {
      actionIdentifier: "default",
      notification: { request: { content: { data: { url: "/bills/abc/pay?month=2026-12" } } } },
    };

    await renderHook(() => useOpenTappedReminder(), { wrapper: createWrapper() });

    expect(push).toHaveBeenCalledWith("/bills/abc/pay?month=2026-12");
  });

  it("opens the tapped reminder once, even when the hook mounts again", async () => {
    mockResponse = {
      actionIdentifier: "default",
      notification: { request: { content: { data: { url: "/bills" } } } },
    };

    const first = await renderHook(() => useOpenTappedReminder(), { wrapper: createWrapper() });
    await first.unmount();
    await renderHook(() => useOpenTappedReminder(), { wrapper: createWrapper() });

    expect(push).toHaveBeenCalledTimes(1);
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });
});
