import { useSelectedMonth } from "../selected-month";

export const resetSelectedMonth = () => useSelectedMonth.getState().reset();
