import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { todayISO } from "@/shared/lib/date";

import { useSelectedMonth } from "./selected-month";

const CHECK_MS = 1000;

/** The calendar day the caller's screens show. It changes only while nothing is open over them, and refetches every query. */
export const useCurrentDay = () => {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const [day, setDay] = useState(() => todayISO());

  useEffect(() => {
    if (!focused) return;
    const check = () => {
      const today = todayISO();
      if (today === day) return;
      const { month, reset } = useSelectedMonth.getState();
      if (month === day.slice(0, 7)) reset();
      setDay(today);
      void queryClient.invalidateQueries();
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    const subscription = AppState.addEventListener("change", check);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [day, focused, queryClient]);

  return day;
};
