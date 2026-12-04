import { create } from "zustand";

import { todayISO } from "@/shared/lib/date";

type SelectedMonthState = {
  month: string;
  setMonth: (month: string) => void;
  reset: () => void;
};

const currentMonth = () => todayISO().slice(0, 7);

export const useSelectedMonth = create<SelectedMonthState>()((set) => ({
  month: currentMonth(),
  setMonth: (month) => set({ month }),
  reset: () => set({ month: currentMonth() }),
}));
