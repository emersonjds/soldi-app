import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { type Href, router } from "expo-router";
import { useEffect } from "react";

import {
  cancelReminders,
  enableReminders,
  type ReminderPrefs,
  readReminderPrefs,
  saveReminderPrefs,
  scheduleReplan,
} from "@/entities/bill/reminder-service";
import type { ReminderTiming } from "@/entities/bill/reminders";

const RETRY_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
const SETTINGS_KEY = ["reminder-settings"];

/** Asked once, then once more 30 days later; after that only Ajustes turns reminders on. */
const shouldOffer = ({ enabled, askedAt, askCount }: ReminderPrefs, now: Date) => {
  if (enabled || askCount >= 2) return false;
  if (askedAt === null) return true;
  return now.getTime() - Date.parse(askedAt) >= RETRY_AFTER_MS;
};

/** Called after a bill or card create; showing the prompt counts as asking, so a swipe-away is an Agora não. */
export const offerReminders = async () => {
  const prefs = await readReminderPrefs();
  const now = new Date();
  if (!shouldOffer(prefs, now)) return;
  await saveReminderPrefs({ askedAt: now.toISOString(), askCount: prefs.askCount + 1 });
  router.push("/reminders-prompt");
};

const isRoute = (url: unknown): url is Href => typeof url === "string" && url.startsWith("/");

/** Covers the tap that cold-starts the app and every tap while it runs. */
export const useOpenTappedReminder = () => {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = response.notification.request.content.data?.url;
    if (!isRoute(url)) return;
    router.push(url);
    // The response outlives the mount; cleared, a remount does not open the route again.
    Notifications.clearLastNotificationResponse();
  }, [response]);
};

export const showRemindersInForeground = () =>
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

export const useReminderSettings = () => {
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => {
      const { status } = await Notifications.getPermissionsAsync();
      return {
        prefs: await readReminderPrefs(),
        granted: status === Notifications.PermissionStatus.GRANTED,
        denied: status === Notifications.PermissionStatus.DENIED,
      };
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY });

  const setEnabled = async (enabled: boolean) => {
    if (enabled) await enableReminders(queryClient);
    else await Promise.all([saveReminderPrefs({ enabled: false }), cancelReminders()]);
    await refresh();
  };

  const setTiming = async (timing: ReminderTiming) => {
    await saveReminderPrefs({ timing });
    scheduleReplan(queryClient);
    await refresh();
  };

  return { settings, setEnabled, setTiming };
};
