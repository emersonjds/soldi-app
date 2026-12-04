import { create } from "zustand";

import { todayISO } from "@/shared/lib/date";

type SelectedMonthState = {
  month: string;
  setMonth: (month: string) => void;
};

export const useSelectedMonth = create<SelectedMonthState>()((set) => ({
  month: todayISO().slice(0, 7),
  setMonth: (month) => set({ month }),
}));
