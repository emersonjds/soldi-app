import { renderHook, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { AppState } from "react-native";

import type { Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";

import {
  cancelReminders,
  readReminderPrefs,
  replanReminders,
  saveReminderPrefs,
  useReplanOnForeground,
} from "./reminder-service";

const mockStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
}));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => "notification-id"),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  PermissionStatus: { DENIED: "denied" },
}));

const notifications = jest.mocked(Notifications);

const bill = (id: string, dueDay: number): Schemas["Bill"] => ({
  id,
  category_id: "category-1",
  name: id,
  amount: "100.00",
  due_day: dueDay,
  active: true,
  variable: false,
});

const monthOf = (rows: Schemas["BillOfMonth"][]) => ({ bills_of_month: rows });

const row = (billId: string, dueDate: string): Schemas["BillOfMonth"] => ({
  bill_id: billId,
  name: billId,
  icon: "home",
  color: "cat-1",
  amount: "100.00",
  due_date: dueDate,
  paid: false,
  overdue: false,
  is_card: false,
  variable: false,
  adjusted: false,
  skipped: false,
});

const seededClient = () => {
  const queryClient = createTestQueryClient();
  queryClient.setDefaultOptions({ queries: { staleTime: Number.POSITIVE_INFINITY } });
  queryClient.setQueryData(["bills"], [bill("rent", 15), bill("power", 20)]);
  queryClient.setQueryData(["month", "2026-11"], monthOf([row("rent", "2026-11-15"), row("power", "2026-11-20")]));
  queryClient.setQueryData(["month", "2026-12"], monthOf([]));
  return queryClient;
};

beforeEach(() => {
  mockStore.clear();
  jest.useFakeTimers({
    now: new Date("2026-11-10T12:00:00-03:00"),
    doNotFake: ["nextTick", "setImmediate", "queueMicrotask", "setTimeout", "setInterval"],
  });
});
afterEach(() => jest.useRealTimers());

describe("reminder preferences", () => {
  it("start disabled, on the day before, never asked", async () => {
    await expect(readReminderPrefs()).resolves.toEqual({ enabled: false, timing: "day-before", askedAt: null });
  });

  it("keep what was saved", async () => {
    await saveReminderPrefs({ enabled: true });
    await saveReminderPrefs({ timing: "due-day" });

    await expect(readReminderPrefs()).resolves.toEqual({ enabled: true, timing: "due-day", askedAt: null });
  });
});

describe("replanReminders", () => {
  it("schedules nothing and creates no channel while reminders are off", async () => {
    await replanReminders(seededClient());

    expect(notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("schedules nothing when the OS permission was denied", async () => {
    await saveReminderPrefs({ enabled: true });
    notifications.getPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      status: Notifications.PermissionStatus.DENIED,
      canAskAgain: false,
      expires: "never",
    });

    await replanReminders(seededClient());

    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("cancels everything, then schedules each reminder on the private `contas` channel", async () => {
    await saveReminderPrefs({ enabled: true });

    await replanReminders(seededClient());

    expect(notifications.setNotificationChannelAsync).toHaveBeenCalledWith("contas", {
      name: "Contas a vencer",
      importance: 3,
      lockscreenVisibility: 0,
    });
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    const [cancelOrder] = notifications.cancelAllScheduledNotificationsAsync.mock.invocationCallOrder;
    expect(cancelOrder).toBeLessThan(notifications.scheduleNotificationAsync.mock.invocationCallOrder[0]);
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: {
        title: "Amanhã vence: rent",
        body: "R$ 100,00 · Toque para pagar",
        data: { url: "/bills/rent/pay?month=2026-11" },
      },
      trigger: { type: "date", date: new Date(2026, 10, 14, 9), channelId: "contas" },
    });
  });

  it("skips a reminder whose 09:00 already passed today", async () => {
    await saveReminderPrefs({ enabled: true });
    const queryClient = seededClient();
    queryClient.setQueryData(["month", "2026-11"], monthOf([row("rent", "2026-11-11")]));

    await replanReminders(queryClient);

    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe("cancelReminders", () => {
  it("cancels every scheduled reminder", async () => {
    await cancelReminders();

    expect(notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });
});

describe("useReplanOnForeground", () => {
  it("replans once idle on mount and again when the app comes back to the foreground", async () => {
    await saveReminderPrefs({ enabled: true });
    const listeners: Parameters<typeof AppState.addEventListener>[1][] = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.push(listener);
      return { remove: jest.fn() };
    });

    await renderHook(() => useReplanOnForeground(), { wrapper: createWrapper(seededClient()) });
    await waitFor(() => expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2));
    for (const listener of listeners) listener("background");
    for (const listener of listeners) listener("active");

    await waitFor(() => expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(4));
  });
});
