import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { AppState } from "react-native";

import { api, dataOrThrow } from "@/shared/api/client";
import { addDays, addMonths, todayISO } from "@/shared/lib/date";

import { billsQuery } from "./queries";
import { planReminders, type ReminderTiming } from "./reminders";

export type ReminderPrefs = { enabled: boolean; timing: ReminderTiming; askedAt: string | null; askCount: number };

const PREFS_KEY = "soldi-reminder-prefs";
const DEFAULT_PREFS: ReminderPrefs = { enabled: false, timing: "day-before", askedAt: null, askCount: 0 };
export const REMINDER_CHANNEL = "contas";

export const readReminderPrefs = async (): Promise<ReminderPrefs> => {
  const stored = await SecureStore.getItemAsync(PREFS_KEY);
  if (!stored) return DEFAULT_PREFS;
  const saved: Partial<ReminderPrefs> = JSON.parse(stored);
  return { ...DEFAULT_PREFS, ...saved };
};

export const saveReminderPrefs = async (change: Partial<ReminderPrefs>) => {
  const prefs = { ...(await readReminderPrefs()), ...change };
  await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(prefs));
  return prefs;
};

// Android 13+ shows the OS permission prompt when the first channel is created, so this runs only after consent.
// A no-op on iOS.
export const createReminderChannel = () =>
  Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: "Contas a vencer",
    importance: Notifications.AndroidImportance.DEFAULT,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });

/** The months holding a due date from tomorrow through the next 31 days. */
const windowMonths = (today: string) => {
  const first = addDays(today, 1).slice(0, 7);
  const last = addDays(today, 31).slice(0, 7);
  return [0, 1, 2].map((offset) => addMonths(first, offset)).filter((month) => month <= last);
};

const fetchMonth = (queryClient: QueryClient, month: string) =>
  queryClient.fetchQuery({
    queryKey: ["month", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/months/{month}", { params: { path: { month } } })),
  });

/** Idempotent: wipes every pending reminder and schedules the plan again (reboots and OEM killers drop alarms). */
export const replanReminders = async (queryClient: QueryClient) => {
  const prefs = await readReminderPrefs();
  if (!prefs.enabled) return;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  const today = todayISO();
  const [bills, ...months] = await Promise.all([
    queryClient.fetchQuery(billsQuery),
    ...windowMonths(today).map((month) => fetchMonth(queryClient, month)),
  ]);
  // At most 31 items keeps under iOS's cap of 64 pending notifications.
  const reminders = planReminders(
    bills,
    months.flatMap((view) => view.bills_of_month),
    today,
    prefs.timing,
  ).filter((reminder) => reminder.date.getTime() > Date.now());
  await createReminderChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { date, title, body, url } of reminders)
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: REMINDER_CHANNEL },
    });
};

/** Waits for the screen to settle; a failed replan keeps what is already scheduled. */
export const scheduleReplan = (queryClient: QueryClient) => {
  // InteractionManager is gone from React Native; idle time is its replacement.
  requestIdleCallback(() => void replanReminders(queryClient).catch(() => undefined));
};

export const enableReminders = async (queryClient: QueryClient) => {
  await createReminderChannel();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await saveReminderPrefs({ enabled: true });
  scheduleReplan(queryClient);
  return true;
};

export const cancelReminders = () => Notifications.cancelAllScheduledNotificationsAsync();

/** Replans on mount and every time the app comes back to the foreground (a timezone change included). */
export const useReplanOnForeground = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    scheduleReplan(queryClient);
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") scheduleReplan(queryClient);
    });
    return () => subscription.remove();
  }, [queryClient]);
};
